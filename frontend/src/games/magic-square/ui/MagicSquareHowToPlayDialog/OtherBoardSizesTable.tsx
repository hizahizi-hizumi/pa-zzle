import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";

type OtherBoardSizesTableProps = {
  columns: readonly string[];
  rows: readonly (readonly string[])[];
};

export function OtherBoardSizesTable({
  columns,
  rows,
}: OtherBoardSizesTableProps) {
  return (
    <table className="w-full table-fixed border-collapse text-left">
      <thead>
        <tr className="border-b">
          {columns.map((column) => (
            <th
              key={column}
              scope="col"
              className="pb-2 font-normal text-muted-foreground text-supporting"
            >
              <HowToPlayPhrases text={column} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.join("/")} className="border-b last:border-b-0">
            {row.map((value, index) =>
              index === 0 ? (
                <th
                  key={columns[index]}
                  scope="row"
                  className="py-2 font-semibold text-body tabular-nums"
                >
                  {value}
                </th>
              ) : (
                <td
                  key={columns[index]}
                  className="py-2 text-body tabular-nums"
                >
                  {value}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
