type AvatarPlaceholderProps = { className?: string };

export function AvatarPlaceholder({ className }: AvatarPlaceholderProps) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <circle cx="32" cy="32" r="32" fill="#e3d6fb" />
      <circle cx="32" cy="26" r="10" fill="#6a2fc2" />
      <path d="M8 64c2-14 12-20 24-20s22 6 24 20z" fill="#6a2fc2" />
    </svg>
  );
}