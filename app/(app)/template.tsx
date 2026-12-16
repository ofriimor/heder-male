/** Re-mounts on every navigation, giving each screen a short, calm entrance. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="stagger">{children}</div>;
}
