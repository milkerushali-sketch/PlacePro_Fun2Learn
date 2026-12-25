export default function StatusCard({ title, value, tone = "neutral" }) {
  return (
    <article className={`status-card ${tone}`}>
      <span>{title}</span>
      <strong>{value}</strong>
    </article>
  );
}
