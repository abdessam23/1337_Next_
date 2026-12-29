# 42 OAuth Implementation Guide

This guide explains how to add 42 OAuth login to the Django backend and React frontend.

## OAuth flow

```text
Frontend
   |
   | User clicks "Login with 42"
   v
Backend /api/auth/42/login/
   |
   | Redirects the browser to 42
   v
42 authorization page
   |
   | User authorizes the application
   v
Backend /api/auth/42/callback/?code=...&state=...
   |
   | Exchanges the code for a 42 access token
   v
42 API /v2/me
   |
   | Finds or creates the local user
   v
Application JWT access and refresh tokens
```

The frontend must never contain the 42 client secret. All communication with the 42 token endpoint must happen on the backend.

## 1. Create a 42 OAuth application

Create an application through the 42 application management page.

You will need:

- Client ID
- Client secret
- Redirect URI

For local development, use:

```text
http://localhost:8000/api/auth/42/callback/
```

The redirect URI must match exactly in 42 and in your backend configuration. For example, `localhost` and `127.0.0.1` are different hosts.

## 2. Configure environment variables

Add these values to the backend environment, for example `conf/.env.backend`:

```env
42_CLIENT_ID=your-client-id
42_CLIENT_SECRET=your-client-secret
42_REDIRECT_URI=http://localhost:8000/api/auth/42/callback/
```

Never commit the real client secret.

It is better to expose these values through Django settings:

```python
FORTY_TWO_CLIENT_ID = os.environ["42_CLIENT_ID"]
FORTY_TWO_CLIENT_SECRET = os.environ["42_CLIENT_SECRET"]
FORTY_TWO_REDIRECT_URI = os.environ["42_REDIRECT_URI"]
```

## 3. Create the login endpoint

The login endpoint starts the OAuth flow by redirecting the browser to 42.

The endpoint should:

1. Read the client ID and redirect URI.
2. Generate a random `state` value.
3. Store the state in the user's Django session.
4. Build the 42 authorization URL.
5. Redirect the browser to 42.

Example:

```python
def forty_two_login(request):
    state = secrets.token_urlsafe(32)
    request.session["42_oauth_state"] = state

    params = {
        "client_id": settings.FORTY_TWO_CLIENT_ID,
        "redirect_uri": settings.FORTY_TWO_REDIRECT_URI,
        "response_type": "code",
        "scope": "public",
        "state": state,
    }

    url = "https://api.intra.42.fr/oauth/authorize"
    return redirect(f"{url}?{urlencode(params)}")
```

The authorization URL should contain:

```text
client_id
redirect_uri
response_type=code
scope=public
state
```

## 4. Protect the callback with state

The callback receives a `code` and the same `state`:

```text
/api/auth/42/callback/?code=abc123&state=random-state
```

The callback must compare the received state with the value stored in the session:

```python
received_state = request.GET.get("state")
saved_state = request.session.get("42_oauth_state")

if not saved_state or received_state != saved_state:
    return HttpResponse("Invalid OAuth state", status=400)

del request.session["42_oauth_state"]
```

The state check protects against OAuth CSRF attacks. Do not skip it.

Also handle authorization denial:

```python
if request.GET.get("error"):
    return HttpResponse("42 authorization was denied", status=400)
```

## 5. Exchange the authorization code for a token

The callback sends the authorization code to:

```text
https://api.intra.42.fr/oauth/token
```

Example using `requests`:

```python
response = requests.post(
    "https://api.intra.42.fr/oauth/token",
    data={
        "grant_type": "authorization_code",
        "client_id": settings.FORTY_TWO_CLIENT_ID,
        "client_secret": settings.FORTY_TWO_CLIENT_SECRET,
        "code": code,
        "redirect_uri": settings.FORTY_TWO_REDIRECT_URI,
    },
    timeout=10,
)

if not response.ok:
    return HttpResponse("Could not obtain 42 token", status=502)

token_data = response.json()
forty_two_access_token = token_data["access_token"]
```

The authorization code is short-lived and can only be used once.

## 6. Fetch the 42 user

Use the 42 access token to call:

```text
https://api.intra.42.fr/v2/me
```

Example:

```python
user_response = requests.get(
    "https://api.intra.42.fr/v2/me",
    headers={"Authorization": f"Bearer {forty_two_access_token}"},
    timeout=10,
)

if not user_response.ok:
    return HttpResponse("Could not fetch 42 user", status=502)

forty_two_user = user_response.json()
```

The response includes values such as:

```json
{
  "id": 12345,
  "login": "username",
  "email": "user@student.42.fr",
  "first_name": "John",
  "last_name": "Doe"
}
```

## 7. Find or create the local user

At minimum, map:

```text
42 login  -> local username
42 email  -> local email
```

A simple first implementation could use:

```python
user, created = User.objects.get_or_create(
    username=forty_two_user["login"],
    defaults={
        "email": forty_two_user["email"],
        "role": User.Role.STUDENT,
    },
)
```

For a robust implementation, store the 42 account ID on the local user model:

```python
forty_two_id = models.PositiveIntegerField(
    unique=True,
    null=True,
    blank=True,
)
```

Use the 42 ID as the external identity instead of relying only on email or username.

Consider these cases:

- The username already exists.
- The email already exists.
- The user was previously registered with a password.
- The 42 email changes.
- Two accounts have conflicting local data.

Create the student profile atomically:

```python
with transaction.atomic():
    user, created = ...
    StudentProfile.objects.get_or_create(user=user)
```

OAuth users do not need a normal password:

```python
user.set_unusable_password()
user.save()
```

## 8. Create application JWT tokens

The project already uses Simple JWT. After finding or creating the user:

```python
refresh = RefreshToken.for_user(user)

access_token = str(refresh.access_token)
refresh_token = str(refresh)
```

The normal application requests should use these application JWTs. The 42 access token is only needed while completing the OAuth login.

## 9. Return the tokens to the frontend

There are two common approaches.

### Option A: Redirect with tokens in the URL

```python
return redirect(
    f"http://localhost:5173/#oauth?access={access_token}&refresh={refresh_token}"
)
```

This is simple for development, but URLs can be logged, copied, or stored in browser history. It should not be the final production design.

### Option B: Secure HTTP-only cookies

```python
response = redirect("http://localhost:5173/")
response.set_cookie(
    "access_token",
    access_token,
    httponly=True,
    secure=False,  # True when using HTTPS in production
    samesite="Lax",
)
return response
```

Cookies are safer against JavaScript token theft, but require configuring Django authentication and the frontend to use cookies.

## 10. Add backend routes

You will need two routes:

```python
(path("42/login/", FortyTwoLoginView.as_view()),)
(path("42/callback/", FortyTwoCallbackView.as_view()),)
```

The login route starts OAuth. The callback route completes it.

## 11. Add the frontend button

OAuth starts with browser navigation, not an AJAX request. A regular link is enough:

```jsx
<a href="/api/auth/42/login/">
  Continue with 42
</a>
```

Or use a button:

```jsx
<button
  type="button"
  onClick={() => {
    window.location.href = "/api/auth/42/login/";
  }}
>
  Continue with 42
</button>
```

The Vite proxy sends `/api` requests to Django during development.

Do not use `fetch()` for the initial OAuth redirect.

## 12. Handle the frontend callback

If the backend redirects to:

```text
http://localhost:5173/#oauth?access=...&refresh=...
```

The frontend can read and store the tokens:

```jsx
useEffect(() => {
  const hash = window.location.hash;

  if (!hash.startsWith("#oauth?")) {
    return;
  }

  const params = new URLSearchParams(hash.slice("#oauth?".length));
  const access = params.get("access");
  const refresh = params.get("refresh");

  if (!access || !refresh) {
    return;
  }

  localStorage.setItem(
    "zineb_tokens",
    JSON.stringify({ access, refresh }),
  );

  window.location.hash = "home";
  window.location.reload();
}, []);
```

The existing frontend API code can then use the stored JWT tokens.

## 13. Test incrementally

### Test the login endpoint

Open:

```text
http://localhost:8000/api/auth/42/login/
```

Expected result:

```text
Redirect to https://api.intra.42.fr
```

### Test invalid state

Open:

```text
http://localhost:8000/api/auth/42/callback/?code=test&state=wrong
```

Expected result:

```text
400 Invalid OAuth state
```

### Test the complete flow

After authorizing at 42:

1. Confirm 42 redirects to your callback.
2. Confirm the backend exchanges the code.
3. Confirm the backend retrieves `/v2/me`.
4. Confirm a local user and student profile exist.
5. Confirm the frontend receives application JWTs.
6. Confirm `/api/auth/me/` returns the authenticated user.

Do not log these values:

- Client secret
- 42 access token
- Application access token
- Application refresh token

## Recommended implementation order

```text
1. Add 42 environment variables
2. Add /42/login/
3. Generate and verify state
4. Add /42/callback/
5. Exchange code for a token
6. Fetch /v2/me
7. Find or create User
8. Create StudentProfile
9. Generate Simple JWT tokens
10. Redirect to the frontend
11. Add the frontend button
12. Store tokens and load the user
13. Add automated tests
```

The main concepts to understand are:

- OAuth authorization-code flow
- Redirect URI
- `state` protection
- Keeping the client secret on the server
- External identity versus local identity
- Converting 42 authentication into an application JWT session
