interface CopyrightFooterProps {
  className?: string;
}

export function CopyrightFooter({ className = '' }: CopyrightFooterProps) {
  return (
    <footer
      className={`mt-auto border-t border-slate-200/80 px-4 py-4 text-center text-xs text-slate-500 sm:px-6 ${className}`}
    >
      <p>© 2026 Tushar Aneyrao. All rights reserved.</p>
    </footer>
  );
}
