type PuzzleBackIconProps = {
  /** 濃い面に白で描くときは、ピースが沈まないよう上げる。 */
  pieceOpacity?: number;
};

// lucide の puzzle と同じ形のピースを線幅2で描くと、chevron-left との2pxの隙間を保てないため、ピースの面だけを塗る。
export function PuzzleBackIcon({ pieceOpacity = 0.2 }: PuzzleBackIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M9 12L15 6A1.414 1.414 0 0 1 17 6L17.917 6.917A0.75 0.75 0 0 0 19.177 6.562A1.875 1.875 0 1 1 21.438 8.823A0.75 0.75 0 0 0 21.083 10.083L22 11A1.414 1.414 0 0 1 22 13L21.083 13.917A0.75 0.75 0 0 1 19.823 13.562A1.875 1.875 0 1 0 17.562 15.823A0.75 0.75 0 0 1 17.917 17.083L17 18A1.414 1.414 0 0 1 15 18L9 12Z"
        fill="currentColor"
        fillOpacity={pieceOpacity}
        stroke="none"
      />
      <path d="m10 18-6-6 6-6" />
    </svg>
  );
}
