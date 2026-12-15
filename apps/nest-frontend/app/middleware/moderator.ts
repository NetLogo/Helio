import httpStatus from "~/data/http-status.json";

export default defineNuxtRouteMiddleware(() => {
  const { user } = useUser().value;
  if (!isModerator(user)) {
    throw createError({ status: httpStatus.forbidden, fatal: true });
  }
});
