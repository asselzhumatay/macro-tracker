import { Show, UserButton } from '@clerk/nextjs';
import Link from 'next/link';

function TopBar() {
  return (
    <header className="border-line border-b">
      <div className="mx-auto flex w-full max-w-[1128px] items-center gap-8 px-pad py-4">
        <Link
          href="/"
          className="font-mono font-semibold text-[15px] uppercase tracking-[0.06em]"
        >
          Macro Tracker
        </Link>
        <span className="flex-1 text-right font-mono text-muted text-xs">
          Estimates by Claude · not medical advice
        </span>
        <Show when="signed-in">
          <UserButton />
        </Show>
      </div>
    </header>
  );
}

export default TopBar;
