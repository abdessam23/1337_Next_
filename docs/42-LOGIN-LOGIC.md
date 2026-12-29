
## Understanding `FortyTwoLoginView`

This view starts the 42 OAuth login process. It does not authenticate the user yet; it redirects the browser to the 42 authorization page.

```python
class FortyTwoLoginView(APIView):
```

Defines a Django REST Framework view class named `FortyTwoLoginView`. `APIView` provides support for HTTP methods such as `GET` and `POST`.

```python
    permission_classes = [AllowAny]
```

Allows anyone to access this endpoint, including users who are not logged in. This is necessary because the endpoint starts the login process.

```python
    def get(self, request):
```

Defines what happens when the browser sends a `GET` request to:

```text
/api/auth/42/login/
```

`self` refers to the view object, and `request` contains information about the browser request.

```python
        client_id = os.environ.get("42_CLIENT_ID")
```

Reads the `42_CLIENT_ID` environment variable. This identifies your application to 42. `os.environ.get()` returns `None` if the variable does not exist.

```python
        redirect_uri = os.environ.get("42_REDIRECT_URI")
```

Reads the callback URL where 42 should send the user after authorization. This URL must exactly match the redirect URI configured in your 42 application.

```python
        if not client_id or not redirect_uri:
```

Checks whether either required value is missing. This is true when either value is `None` or an empty string.

```python
            return HttpResponse(
                "42 OAuth is not configured. Set 42_CLIENT_ID and 42_REDIRECT_URI.",
                status=503,
                content_type="text/plain",
            )
```

Stops the method and returns a plain-text `503 Service Unavailable` response. The server is running, but OAuth is unavailable because its configuration is incomplete.

```python
        state = secrets.token_urlsafe(32)
```

Creates a secure random string called `state`. This value protects the OAuth flow against CSRF attacks. The number `32` specifies the amount of random data used to create the value.

```python
        request.session["42_oauth_state"] = state
```

Stores the generated state in the user's Django session. The callback must later compare the state returned by 42 with this stored value.

```python
        query = urlencode({
```

Starts creating URL query parameters. `urlencode()` safely converts a Python dictionary into URL parameters and escapes special characters.

```python
            "client_id": client_id,
```

Tells 42 which application is making the request.

```python
            "redirect_uri": redirect_uri,
```

Tells 42 where to redirect the user after authorization. It must match the URI registered in the 42 application settings.

```python
            "response_type": "code",
```

Requests the OAuth authorization-code flow. 42 will return a temporary authorization code instead of directly returning an access token to the browser.

```python
            "scope": "public",
```

Requests permission to read public information from the 42 account.

```python
            "state": state,
```

Sends the random state value to 42. 42 should return the same value to your callback URL.

```python
        })
```

Closes the dictionary and finishes generating the encoded query string.

```python
        return redirect(f"https://api.intra.42.fr/oauth/authorize?{query}")
```

The user then:

Logs in to 42.
Authorizes your application.
Gets redirected to your callback endpoint.
At this point, this method is finished. The callback method still needs to:

Receive code and state.
Verify the state.
Exchange the code for a 42 access token.
Request /v2/me.
Find or create the local user.
Generate your application's JWT tokens.
Redirect the user back to the frontend.

Redirects the browser to the 42 authorization page. The user then logs in, authorizes the application, and is redirected to your callback endpoint.

## What the callback must do next

After this login view finishes, the callback must:

1. Receive the `code` and `state` query parameters.
2. Verify that the received state matches the value stored in the session.
3. Exchange the authorization code for a 42 access token.
4. Request the user's data from `https://api.intra.42.fr/v2/me`.
5. Find or create the local user.
6. Create a local student profile when necessary.
7. Generate the application's JWT access and refresh tokens.
8. Redirect the user back to the frontend.

## Duplicate-class warning

Do not define `FortyTwoLoginView` twice in the same file. If the class is defined twice, Python silently replaces the first definition with the second one. Remove any empty duplicate such as:

```python
class FortyTwoLoginView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        pass
```

This placeholder has no effect if another `FortyTwoLoginView` is defined later.
