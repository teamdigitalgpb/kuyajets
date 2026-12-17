import type { ReactNode } from "react";

/** Top of an inner page: the title painted large on the board, ruled off below. */
export function PageHead({ title, children, aside }: { title: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-b-[3px] border-ink bg-board">
      <div className="wrap grid items-end gap-8 py-12 sm:py-16 md:grid-cols-[1fr_auto]">
        <div>
          <h1 className="text-[3.2rem] font-black leading-[0.88] sm:text-[4.5rem] lg:text-[5.5rem]">{title}</h1>
          {children && <div className="mt-5 max-w-2xl text-lg text-muted">{children}</div>}
        </div>
        {aside}
      </div>
    </section>
  );
}
