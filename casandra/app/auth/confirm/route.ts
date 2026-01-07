import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next") ?? "/";

  const redirectTo = new URL(request.url);
  redirectTo.pathname = next;
  redirectTo.searchParams.delete("token_hash");
  redirectTo.searchParams.delete("type");
  redirectTo.searchParams.delete("next");

  if (tokenHash && type) {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

    try {
      // For email confirmation, we need to verify the OTP
      // The email parameter might be encoded in the token or we need to extract it differently
      // For password reset, redirect to reset password page with the token
      if (type === "recovery") {
        const resetUrl = new URL(request.url);
        resetUrl.pathname = "/reset-password";
        resetUrl.searchParams.set("token_hash", tokenHash);
        resetUrl.searchParams.set("type", type);
        return NextResponse.redirect(resetUrl);
      }

      // For email verification, we'll redirect to login with a success message
      if (type === "email" || type === "signup") {
        // Verify the token with the backend
        const response = await fetch(`${apiUrl}/api/auth/verify-otp`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            token: tokenHash,
            type: type,
            // Note: In production, you might need to pass email differently
            // or use a different verification endpoint
          }),
        });

        if (response.ok) {
          // Redirect to login with success message
          const loginUrl = new URL(request.url);
          loginUrl.pathname = "/login";
          loginUrl.searchParams.set("verified", "true");
          return NextResponse.redirect(loginUrl);
        }
      }
    } catch (error) {
      console.error("Token verification error:", error);
    }
  }

  // Redirect to error page if verification fails
  const errorUrl = new URL(request.url);
  errorUrl.pathname = "/error";
  return NextResponse.redirect(errorUrl);
}
