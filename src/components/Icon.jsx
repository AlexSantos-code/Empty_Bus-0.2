/** Ícone do sprite SVG do index.html (ex.: <Icon id="back" />). */
export default function Icon({ id }) {
  return (
    <svg aria-hidden="true">
      <use href={`#ic-${id}`} />
    </svg>
  );
}
