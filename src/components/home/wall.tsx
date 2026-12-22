import Link from "next/link";
import { Book } from "@/components/art/book";
import { Chart } from "@/components/art/chart";
import { Phone } from "@/components/art/phone";
import { Poster } from "@/components/art/poster";

/** The palette at work: four jobs for one made-up pool, side by side without a gap. */
export function Wall() {
  return (
    <section className="wall" aria-labelledby="wall-title">
      <div className="wall-poster" role="img" aria-label="A poster for a night at the pool, in the colours of the palette">
        <Poster />
      </div>
      <div className="wall-words">
        <h2 id="wall-title">Four jobs, one palette</h2>
        <p>The pool is made up, the colours are the ones above. Its poster, app, book and chart use nothing else, except black or white where a palette colour could not be read.</p>
        <p>
          <Link href="/generator/?tab=preview">Try other colours in these places</Link>
        </p>
      </div>
      <div className="wall-phone" role="img" aria-label="An app for booking a lane, in the colours of the palette">
        <Phone />
      </div>
      <div className="wall-book" role="img" aria-label="A book cover, in the colours of the palette">
        <Book />
      </div>
      <div className="wall-chart" role="img" aria-label="A chart of who comes to the pool at which hour, in the colours of the palette">
        <Chart />
      </div>
    </section>
  );
}
