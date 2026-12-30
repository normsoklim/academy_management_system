// shortcut: drawn slides instead of a video, until a video host is chosen (D33, D58) and P3.3-02
// embeds its player. Like a video, the picture and its captions are not translated.
const SLIDES = [
  { until: 460, caption: "If a slide needs two headlines, it's two slides." },
  { until: 690, caption: "Ask for one chart, and say what it should prove." },
  { until: Infinity, caption: "Write the headline last, once you know the point." },
];

const HEADING = "font-bold leading-[1.08] tracking-[-0.02em]";
const Bars = ({ heights }: { heights: number[] }) =>
  heights.map((height, i) => (
    <span
      key={i}
      className={`flex-1 ${height === 100 ? "bg-lms-ai" : "bg-lms-ai/25"}`}
      style={{ height: `${height}%` }}
    />
  ));

/** Fills its parent, which must be a size container. */
export function SampleVideo({
  lesson,
  position,
  captions,
}: {
  lesson: { id: string; title: string; moduleTitle: string };
  position: number;
  captions: boolean;
}) {
  const drawn = lesson.id === "building-the-slides";
  const slide = SLIDES.findIndex((s) => position < s.until);
  return (
    <div lang="en" className="absolute inset-0 px-[7cqw] py-[6cqw] text-[#3b2699]">
      {!drawn ? (
        <div className="flex flex-col gap-[2cqw]">
          <p className="text-[2.6cqw] font-semibold text-lms-ai">{lesson.moduleTitle}</p>
          <p className={`max-w-[80cqw] text-[5cqw] ${HEADING}`}>{lesson.title}</p>
        </div>
      ) : slide === 0 ? (
        <div className="flex h-full flex-col justify-between">
          <p className={`text-[6cqw] ${HEADING}`}>
            One idea
            <br />
            per slide
          </p>
          <div
            aria-hidden="true"
            className="grid grid-cols-3 gap-[2.4cqw] *:h-[14cqw] *:rounded-[1.4cqw] *:bg-white *:p-[2cqw]"
          >
            <div className="flex flex-col gap-[1.1cqw] *:rounded-[1cqw]">
              <span className="h-[1.6cqw] w-[70%] bg-lms-ai" />
              <span className="h-[1cqw] bg-lms-ai/25" />
              <span className="h-[1cqw] w-[60%] bg-lms-ai/25" />
            </div>
            <div className="flex items-end gap-[1cqw]">
              <Bars heights={[35, 60, 100]} />
            </div>
            <div>
              <span className="block h-full rounded-[0.8cqw] bg-lms-ai/25" />
            </div>
          </div>
        </div>
      ) : slide === 1 ? (
        <div className="flex h-full items-center gap-[5cqw]">
          <p className={`flex-1 text-[5.4cqw] ${HEADING}`}>Let the chart make the point</p>
          <div
            aria-hidden="true"
            className="flex h-[30cqw] flex-1 items-end gap-[1.6cqw] rounded-[1.6cqw] bg-white p-[3cqw]"
          >
            <Bars heights={[30, 42, 55, 100]} />
          </div>
        </div>
      ) : (
        <div className="flex h-full flex-col justify-center gap-[3cqw]">
          <p className="text-[3cqw] text-[#6b5bb0] line-through">Q3 sales overview</p>
          <p className={`text-[6cqw] ${HEADING}`}>Sales grew because repeat customers came back</p>
        </div>
      )}
      {drawn && captions ? (
        <p className="absolute bottom-[3%] left-1/2 z-10 w-max max-w-[84%] -translate-x-1/2 rounded-lg bg-lms-dark/92 px-3.5 py-[7px] text-center text-[clamp(13px,2cqw,17px)] leading-[1.4] text-white">
          {SLIDES[slide]!.caption}
        </p>
      ) : null}
    </div>
  );
}
