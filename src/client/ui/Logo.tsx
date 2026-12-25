export default function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? "brand-small" : ""}`}>Cờ Tỷ Phú</span>
  );
}
