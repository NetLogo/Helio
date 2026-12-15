export default defineNuxtRouteMiddleware((to) => {
  if (useUser().value.isLoggedIn) {
    return navigateTo(getSafeNextPath(to.query.next));
  }
});
