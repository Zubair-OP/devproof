/** The one error format every API route uses. */
export interface ApiErrorBody {
  error: {
    /** Stable, upper case code the frontend can check, such as POST_NOT_FOUND. */
    code: string;
    /** Plain sentence that is safe to show to the user. */
    message: string;
  };
}
