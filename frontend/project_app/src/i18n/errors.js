import { messages } from "./messages.js";
// Django error codes/messages remain separate from translated UI. Unknown server prose
// gets a localized fallback until the backend provides stable, documented error codes.
export function errorKey(message) {
  if (Object.hasOwn(messages.en, message)) return message;
  const value = String(message).toLowerCase();
  if (
    value.includes("no active account") ||
    value.includes("invalid credentials")
  )
    return "Invalid username or password.";
  if (value.includes("username") && value.includes("already"))
    return "This username is already taken.";
  if (value.includes("email") && value.includes("already"))
    return "This email is already in use.";
  if (value.includes("valid email")) return "Enter a valid email address.";
  if (value.includes("blank") || value.includes("required"))
    return "This field is required.";
  if (value.includes("password") && /short|common|numeric|similar/.test(value))
    return "Please choose a stronger password.";
  if (value.includes("suspended")) return "Your account has been suspended. If you think this was a mistake, please contact our support team and we'll review your case."
  if (value.includes("please wait") || value.includes("too many failed login")) return message;
  return "Please check your details.";
}
