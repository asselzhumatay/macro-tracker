import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

// Everything except the sign-in and sign-up pages requires a signed-in user.
// /api/py/* is served by FastAPI, which checks the Clerk token itself.
const isPublic = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)']);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
};
