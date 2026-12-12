"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useDialogBackdropClose } from "@/lib/useBackdropClose";

export type LandingDialogKind = "get-started" | "see-demo" | null;

type DemoStepKey = "build" | "launch" | "grow";

const DEMO_STEPS: Record<DemoStepKey, { title: string; copy: string }> = {
  build: {
    title: "Design & build in one workspace",
    copy: "Turn rough concepts into responsive components, interactive prototypes, and clean production code without switching tools.",
  },
  launch: {
    title: "Ship to production in seconds",
    copy: "Deploy previews and global releases with automatic optimization, custom domains, and instant rollbacks built right in.",
  },
  grow: {
    title: "Iterate faster with real product insights",
    copy: "Measure adoption, run focused experiments, and scale what works so your product grows smoothly with your users.",
  },
};

interface LandingDialogsProps {
  activeDialog: LandingDialogKind;
  onClose: () => void;
}

export function LandingDialogs({
  activeDialog,
  onClose,
}: LandingDialogsProps) {
  const startDialogRef = useRef<HTMLDialogElement | null>(null);
  const demoDialogRef = useRef<HTMLDialogElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  }>({ message: "", isError: false });
  const [demoStep, setDemoStep] = useState<DemoStepKey>("build");

  useEffect(() => {
    const startDlg = startDialogRef.current;
    const demoDlg = demoDialogRef.current;

    if (activeDialog === "get-started") {
      if (demoDlg?.open) demoDlg.close();
      if (startDlg && !startDlg.open) startDlg.showModal();
    } else if (activeDialog === "see-demo") {
      if (startDlg?.open) startDlg.close();
      if (demoDlg && !demoDlg.open) demoDlg.showModal();
    } else {
      if (startDlg?.open) startDlg.close();
      if (demoDlg?.open) demoDlg.close();
    }
  }, [activeDialog]);

  const handleCloseStart = () => {
    setFeedback({ message: "", isError: false });
    onClose();
  };

  const {
    onDialogMouseDown: onStartDialogMouseDown,
    onDialogClick: onStartDialogClick,
  } = useDialogBackdropClose(handleCloseStart);
  const {
    onDialogMouseDown: onDemoDialogMouseDown,
    onDialogClick: onDemoDialogClick,
  } = useDialogBackdropClose(onClose);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFeedback({
        message: "Please enter a valid work email address.",
        isError: true,
      });
      emailInputRef.current?.focus();
      return;
    }
    setFeedback({
      message: `Workspace invite prepared for ${trimmed}.`,
      isError: false,
    });
    setEmail("");
  };

  const currentDemo = DEMO_STEPS[demoStep];

  return (
    <>
      {/* Get Started Accessible Dialog */}
      <dialog
        ref={startDialogRef}
        className="nova-dialog"
        id="dialog-get-started"
        aria-labelledby="dialog-start-title"
        onClose={handleCloseStart}
        onMouseDown={onStartDialogMouseDown}
        onClick={onStartDialogClick}
      >
        <div className="dialog-inner">
          <div className="dialog-header">
            <div>
              <h2 id="dialog-start-title" className="dialog-title">
                Start building with Nova
              </h2>
              <p className="dialog-desc">
                Enter your email to create your workspace and launch your first
                project.
              </p>
            </div>
            <button
              type="button"
              className="dialog-close"
              aria-label="Close dialog"
              onClick={handleCloseStart}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <form
            id="get-started-form"
            noValidate
            onSubmit={handleSubmit}
            style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
          >
            <div className="form-field">
              <label htmlFor="workspace-email" className="form-label">
                Work email
              </label>
              <input
                ref={emailInputRef}
                id="workspace-email"
                name="email"
                type="email"
                className="form-input"
                placeholder="you@company.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
            >
              <span>Create Workspace</span>
              <svg
                className="icon-arrow"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.75 10H16.25M16.25 10L11.25 5M16.25 10L11.25 15"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <p
              id="form-feedback"
              className={`form-feedback${feedback.isError ? " is-error" : ""}`}
              role="status"
              aria-live="polite"
            >
              {feedback.message}
            </p>
          </form>
        </div>
      </dialog>

      {/* See Demo Accessible Dialog */}
      <dialog
        ref={demoDialogRef}
        className="nova-dialog"
        id="dialog-see-demo"
        aria-labelledby="dialog-demo-title"
        onClose={onClose}
        onMouseDown={onDemoDialogMouseDown}
        onClick={onDemoDialogClick}
      >
        <div className="dialog-inner">
          <div className="dialog-header">
            <div>
              <h2 id="dialog-demo-title" className="dialog-title">
                Nova Interactive Preview
              </h2>
              <p className="dialog-desc">
                Explore how Nova takes an idea from design to launch.
              </p>
            </div>
            <button
              type="button"
              className="dialog-close"
              aria-label="Close dialog"
              onClick={onClose}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <div className="demo-stage">
            <div
              className="demo-steps"
              role="tablist"
              aria-label="Nova workflow stages"
            >
              {(["build", "launch", "grow"] as DemoStepKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className="demo-step-btn"
                  role="tab"
                  aria-selected={demoStep === key}
                  onClick={() => setDemoStep(key)}
                >
                  {key === "build"
                    ? "Build"
                    : key === "launch"
                      ? "Launch"
                      : "Grow"}
                </button>
              ))}
            </div>
            <div
              className="demo-panel"
              role="tabpanel"
              id="demo-panel-content"
            >
              <p className="demo-panel-title" id="demo-title">
                {currentDemo.title}
              </p>
              <p className="demo-panel-copy" id="demo-copy">
                {currentDemo.copy}
              </p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={onClose}
          >
            <span>Get Started</span>
            <svg
              className="icon-arrow"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3.75 10H16.25M16.25 10L11.25 5M16.25 10L11.25 15"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>
      </dialog>
    </>
  );
}
