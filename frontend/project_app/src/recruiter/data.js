export const offerStatuses = { DRAFT: "Draft", PUBLISHED: "Published", CANCEL: "Closed" };
export const decisions = { IN_PROGRESS: "In progress", ACCEPTED: "Accepted", REJECTED: "Rejected" };
// Match the API's UTC calendar date, including near midnight in other time zones.
export const offerToday = (now = new Date()) => now.toISOString().slice(0, 10);
export function recruiterError(error) {
  if (error?.status === 401) return "Please sign in again.";
  if (error?.status === 403) return "Recruiter access required";
  if (error?.status === 404) return "This record is no longer available.";
  return "Could not complete the request. Please try again.";
}
export function listResponse(value) {
  if (!Array.isArray(value)) throw new Error("Unexpected list response");
  return value;
}
export function offerPayload(values, status) {
  return { title: values.title.trim(), location: values.location.trim(), description: values.description.trim(), deadline: values.deadline || null, status };
}
