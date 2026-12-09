export function StockPilotLogo({ size = 40 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-xl bg-gradient-to-br from-[#477BFF] via-[#36C9E8] to-[#986BFF] p-0.5 shadow-[0_6px_20px_rgba(71,123,255,0.35)] shrink-0"
      aria-hidden="true"
    >
      <div className="w-full h-full rounded-[10px] bg-[#101426] ring-1 ring-white/10 flex items-center justify-center">
        <svg
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="sp-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop stopColor="#36C9E8" />
              <stop offset="0.55" stopColor="#477BFF" />
              <stop offset="1" stopColor="#986BFF" />
            </linearGradient>
          </defs>
          {/* Upper pilot cube / chevron */}
          <path
            d="M12 2.8L20.2 7.4L12 12L3.8 7.4L12 2.8Z"
            fill="url(#sp-grad)"
          />
          {/* Middle inventory layer */}
          <path
            d="M4.5 12L12 16.2L19.5 12"
            stroke="#36C9E8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Lower inventory layer */}
          <path
            d="M4.5 16.6L12 20.8L19.5 16.6"
            stroke="#986BFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
