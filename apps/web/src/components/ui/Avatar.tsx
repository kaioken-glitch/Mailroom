export default function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size }} aria-hidden>
      {name[0]}
    </span>
  );
}