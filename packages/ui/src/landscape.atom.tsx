import { AudioLines, Mic, Pause, Square } from 'lucide-react'
export const Landscape = () => {
  return (
    <div className="landscape" aria-hidden="true">
      <svg className="scene" viewBox="0 0 750 960" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sky" x2="0.05" y2="1">
            <stop stopColor="#f47e71" />
            <stop offset=".36" stopColor="#ffc28f" />
            <stop offset=".66" stopColor="#ffe3a2" />
          </linearGradient>
          <linearGradient id="light" x2="0" y2="1">
            <stop stopColor="#fffae5" />
            <stop offset="1" stopColor="#ffe1a3" />
          </linearGradient>
          <linearGradient id="near" x2="0.1" y2="1">
            <stop stopColor="#b72939" />
            <stop offset="1" stopColor="#611330" />
          </linearGradient>
          <linearGradient id="ridge" x2=".3" y2="1">
            <stop stopColor="#ed4b3b" />
            <stop offset="1" stopColor="#bd1d37" />
          </linearGradient>
          <filter id="grain">
            <feTurbulence type="fractalNoise" baseFrequency=".67" numOctaves="3" stitchTiles="stitch" />
          </filter>
        </defs>
        <rect width="750" height="960" fill="url(#sky)" />
        <circle cx="428" cy="395" r="115" fill="url(#light)" />
        <path
          fill="#ffe2b5"
          opacity=".58"
          d="M0 369q75-16 120-7t160 4q-50 7-124 6t-156 9M520 305q92-6 133-21t97-20v17q-87 20-230 24M295 434q125-5 245-2t210-18v24Z"
        />
        <path
          fill="#f49a68"
          d="M0 397Q100 453 168 440C210 432 248 452 278 460Q320 480 384 493Q440 486 482 461T555 442Q603 442 643 402Q687 364 750 371V960H0Z"
        />
        <path
          fill="#fa7954"
          d="M0 350C120 362 134 440 252 462C365 481 378 538 543 507Q692 438 750 431V960H0Z"
        />
        <path
          fill="#ef5945"
          d="M750 374Q698 377 655 436C605 498 516 461 462 512C404 569 370 535 276 571L0 696V960H750Z"
        />
        <path
          fill="url(#ridge)"
          d="M0 448Q52 455 133 520C208 581 308 534 448 603Q544 663 750 650V960H0Z"
        />
        <path fill="#d43439" d="M750 479C620 489 595 589 409 607S155 681 0 686V960H750Z" />
        <path
          fill="url(#near)"
          d="M0 578Q90 569 215 646C313 705 417 641 531 716Q646 773 750 738V960H0Z"
        />
        <path
          fill="#8e1833"
          d="M750 599Q673 630 619 677C543 744 433 706 364 745Q258 799 0 772V960H750Z"
        />
        <path fill="#631630" d="M0 681C136 690 233 823 390 812Q597 792 750 907V960H0Z" />
        <path fill="#46132a" d="M750 753C581 760 491 891 291 900Q182 903 53 960H750Z" />
        <g stroke="#8e3834" strokeWidth="2.7" fill="none" strokeLinecap="round">
          <path d="M268 319q9-2 14 5q2-9 13-11M239 345q5-2 10 3q2-6 9-7M304 300q5-1 9 2q2-5 6-5" />
        </g>
        <rect
          width="750"
          height="960"
          filter="url(#grain)"
          opacity=".23"
          style={{ mixBlendMode: 'multiply' }}
        />
      </svg>
      <div className="viewfinder">
        <i />
        <i />
        <i />
        <i />
        <span className="rec">
          <b /> REC
        </span>
        <div className="mockControls">
          <span>
            <Square fill="white" />
          </span>
          <strong>00:24</strong>
          <Pause fill="currentColor" />
          <em />
          <Mic />
          <AudioLines />
        </div>
      </div>
    </div>
  )
}
