declare namespace Cloudflare {
  interface Env {
    // The three settings the staff dashboard needs. They belong in the host's settings, never in this repository.
    /** The main owner's Google address. This person always has full access, and the dashboard cannot remove them. */
    SHOP_OWNER_EMAIL?: string;
    /** From the "Web application" client in Google Cloud, which lists https://<site>/auth/google/callback. */
    GOOGLE_CLIENT_ID?: string;
    /** From the same client. Keep it secret. */
    GOOGLE_CLIENT_SECRET?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
