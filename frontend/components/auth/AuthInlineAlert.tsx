export interface AuthInlineFeedback {
  message: string;
  tone: "error" | "success" | "info";
}

export function AuthInlineAlert({
  feedback,
}: {
  feedback: AuthInlineFeedback | null;
}) {
  if (!feedback) return null;

  return (
    <div
      className={`auth-inline-alert is-${feedback.tone}`}
      role={feedback.tone === "error" ? "alert" : "status"}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {feedback.tone === "success" ? (
          <path d="M20 6L9 17l-5-5" />
        ) : (
          <>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </>
        )}
      </svg>
      <span>{feedback.message}</span>
    </div>
  );
}
