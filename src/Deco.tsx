// Holiday trimming for a card: a string of bulbs, and a glint when the pointer arrives.
// It is invisible until the event's stylesheet is loaded.
export default function Deco() {
  return <span className="deco" aria-hidden="true"><i className="bulbs a" /><i className="bulbs b" /><i className="glint" /></span>
}
