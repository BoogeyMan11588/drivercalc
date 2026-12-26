import { clerkMiddleware } from '@clerk/nextjs/server';

const isPublicPath = (pathname: string) =>
  pathname === '/network-test' ||
  pathname.startsWith('/network-test/') ||
  pathname === '/sign-in' ||
  pathname.startsWith('/sign-in/') ||
  pathname === '/healthz';

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicPath(request.nextUrl.pathname)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/(.*)',
  ],
};
