import React from "react";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { scene } from "@/lib/scene-assets";

interface AuthCardShellProps {
  title: string;
  subtitle: string;
  badge?: string;
  backTo?: string;
  backLabel?: string;
  children: React.ReactNode;
}

export function AuthCardShell({
  title,
  subtitle,
  badge = "Member Pavilion",
  backTo = "/hub",
  backLabel = "Back to Hub",
  children,
}: AuthCardShellProps) {
  return (
    <div className="min-h-dvh flex flex-col relative bg-bg text-text selection:bg-primary/20">
      <ScenicBackdrop />
      <PageHeader
        backTo={backTo}
        backLabel={backLabel}
        title={title}
        subtitle={subtitle}
        badge={badge}
        hideAccountMenu
      />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12 relative z-10">
        <div className="w-full max-w-md">
          <Panel variant="raised" padding="lg" watermark="crest">
            <div className="mb-6 flex items-center gap-3">
              <img
                src={scene.logo}
                alt="The Willow Pavilion"
                className="h-10 w-10 object-contain shrink-0"
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent-gold">
                  {badge}
                </p>
                <h2 className="font-display text-xl font-black uppercase tracking-wide text-text">
                  {title}
                </h2>
              </div>
            </div>
            {children}
          </Panel>
        </div>
      </main>
    </div>
  );
}
