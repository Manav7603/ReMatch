/** The poster's knight, facing left. Its two tones come from CSS. */
export function Knight({ className }: { className: string }) {
  return (
    <svg className={`knight ${className}`} viewBox="5 5 35 35" aria-hidden="true">
      <path
        className="light"
        d="M22 10C32.5 11 38.5 18 38 39H15C15 30 25 32.5 23 18C24.38 20.91 18.45 25.37 16 27C13 29 13.18 31.34 11 31C9.96 30.06 12.41 27.96 11 28C10 28 11.19 29.23 10 30C9 30 6 31 6 26C6 24 12 14 12 14S13.89 12.1 14 10.5C13.27 9.51 13.5 8.5 13.5 7.5C14.5 6.5 16.5 10 16.5 10H18.5S19.28 8.01 21 7C22 7 22 10 22 10Z"
      />
      <path className="shade" d="M22 10C32.5 11 38.5 18 38 39H29C31.5 24 29 14.5 22 10Z" />
      <path className="shade" d="M23 18C24.4 20.9 18.5 25.4 16 27C19.5 26.6 23 24.5 23.3 22C23.5 20.3 23.3 19 23 18Z" />
      <circle className="shade" cx="15.3" cy="15.7" r="0.75" />
    </svg>
  )
}
