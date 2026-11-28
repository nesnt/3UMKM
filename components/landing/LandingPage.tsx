"use client";

import Link from "next/link";
import { useState } from "react";
import { HeroWaveBackdrop } from "./HeroWaveBackdrop";
import { LandingDialogs, type LandingDialogKind } from "./LandingDialogs";
import { Navbar } from "./Navbar";
import "./landing.css";

export function LandingPage() {
  const [activeDialog, setActiveDialog] = useState<LandingDialogKind>(null);

  return (
    <div className="landing-root" id="top">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <div className="hero-stage">
        <HeroWaveBackdrop />

        <div className="page-shell">
          <Navbar />

          <main id="main-content" className="hero-main">
            <section className="hero-content" aria-labelledby="hero-heading">
              <p className="hero-eyebrow" aria-label="Build, Launch, Grow">
                <span>BUILD</span>
                <span className="eyebrow-dot" aria-hidden="true" />
                <span>LAUNCH</span>
                <span className="eyebrow-dot" aria-hidden="true" />
                <span>GROW</span>
              </p>

              <h1 id="hero-heading" className="hero-title">
                <span className="line-break">Turn Ideas Into</span>
                <span className="line-break">Real Products</span>
              </h1>

              <p className="hero-subtitle">
                <span className="sub-line">
                  A modern platform to design, build
                </span>
                <span className="sub-line">and grow your ideas faster.</span>
              </p>

              <div className="hero-actions">
                <Link href="/dashboard" className="btn btn-primary">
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

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setActiveDialog("see-demo")}
                >
                  <span>See Demo</span>
                  <svg
                    className="icon-play"
                    viewBox="0 0 12 14"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M1.2 1.65C1.2 0.98 1.93 0.57 2.5 0.91L10.85 6.26C11.38 6.6 11.38 7.4 10.85 7.74L2.5 13.09C1.93 13.43 1.2 13.02 1.2 12.35V1.65Z"
                      fill="currentColor"
                    />
                  </svg>
                </button>
              </div>
            </section>
          </main>
        </div>
      </div>

      <LandingDialogs
        activeDialog={activeDialog}
        onClose={() => setActiveDialog(null)}
      />
    </div>
  );
}
