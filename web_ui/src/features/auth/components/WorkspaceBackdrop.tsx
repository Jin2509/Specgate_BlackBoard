// Fills the screen behind the sign-in screens with the drawn team blackboard, darkened where text sits on top.

/**
 * A CSS background rather than next/image: Next keeps visited routes mounted but hidden, and a `fill` image inside a
 * hidden route reports a zero height.
 */
export function WorkspaceBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 bg-background bg-[url('/login-background.svg')] bg-cover bg-center"
    >
      <div className="absolute inset-0 bg-linear-to-r from-black/70 via-black/35 to-black/10" />
      <div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-black/50" />
    </div>
  );
}
