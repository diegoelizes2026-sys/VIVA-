import { MEDIA_LICENSE, wgerUrl, type ExerciseMedia } from "@/lib/exercise-media";

/** Ilustrações do exercício (início e fim do movimento) com o crédito exigido pela licença. */
export function ExerciseFigures({ media, name }: { media: ExerciseMedia; name: string }) {
  const two = media.imgs.length === 2;
  return <figure className="pp-figs">
    <div className={"pp-figs-row" + (media.imgs.length > 2 ? " many" : "")}>
      {media.imgs.map((src, i) => <div key={src} className="pp-fig">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`${name}: ${two ? (i === 0 ? "posição inicial" : "posição final") : `etapa ${i + 1}`}`} loading="lazy" decoding="async" />
        {two && <span>{i === 0 ? "Início" : "Fim"}</span>}
      </div>)}
    </div>
    <figcaption>Ilustração: {media.author} · <a href={wgerUrl(media.wger)} target="_blank" rel="noopener noreferrer">wger.de</a> · <a href={MEDIA_LICENSE.url} target="_blank" rel="noopener noreferrer license">{MEDIA_LICENSE.name}</a> · adaptada</figcaption>
  </figure>;
}

/** Miniatura (primeira ilustração) para listas. */
export function ExerciseThumb({ media }: { media: ExerciseMedia }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="pp-thumb" src={media.imgs[0]} alt="" loading="lazy" decoding="async" width={44} height={44} />;
}
