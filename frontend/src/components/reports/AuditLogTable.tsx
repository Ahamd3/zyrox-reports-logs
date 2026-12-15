import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronUp,
  ShieldCheck,
} from 'lucide-react'
import { useMemo } from 'react'

import type { AuditPage, AuditRow } from '../../api/types'
import { pageWindow, timeLabel } from '../../lib/format'
import { ErrorNote, LoadingRows, ResultBadge } from '../ui'

interface Props {
  data: AuditPage | null
  loading: boolean
  error: string | null
  sorting: SortingState
  onSortingChange: (next: SortingState) => void
  pageIndex: number
  onPageChange: (pageIndex: number) => void
  onReview: (row: AuditRow) => void
}

/**
 * The Audit Log tab: who changed what, and whether a second person approved it.
 * Rows with result "pending" get a Review button that writes a real decision.
 */
export function AuditLogTable({
  data,
  loading,
  error,
  sorting,
  onSortingChange,
  pageIndex,
  onPageChange,
  onReview,
}: Props) {
  const columns = useMemo<ColumnDef<AuditRow>[]>(
    () => [
      {
        accessorKey: 'occurred_at',
        header: 'Time',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-[13px] text-[#dbe7fb]">{timeLabel(row.original.occurred_at)}</span>
        ),
      },
      {
        accessorKey: 'actor',
        header: 'Actor',
        cell: ({ row }) => (
          <span className="block min-w-0">
            <span className="block truncate text-[13px] text-[#dbe7fb]">{row.original.actor}</span>
            <span className="block truncate text-[11px] text-z-muted">{row.original.actor_role}</span>
          </span>
        ),
      },
      {
        accessorKey: 'action',
        header: 'Action',
        cell: ({ row }) => (
          <span className="block min-w-0">
            <span className="block truncate text-[13px] text-[#dbe7fb]">{row.original.action}</span>
            <span className="block truncate text-[11px] text-z-muted" title={row.original.target}>
              {row.original.target}
            </span>
          </span>
        ),
      },
      {
        accessorKey: 'result',
        header: 'Approval',
        cell: ({ row }) => (
          <span className="flex flex-col items-start gap-1">
            <ResultBadge result={row.original.result} />
            {row.original.approved_by && (
              <span className="text-[10.5px] text-z-muted">by {row.original.approved_by}</span>
            )}
          </span>
        ),
      },
      {
        id: 'review',
        header: 'Action',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.result === 'pending' ? (
            <button
              type="button"
              onClick={() => onReview(row.original)}
              className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-medium text-z-bluelight hover:text-white"
            >
              Review
              <ChevronRight className="h-[14px] w-[14px]" strokeWidth={2.4} />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[12px] text-z-muted">
              <ShieldCheck className="h-[13px] w-[13px]" strokeWidth={2} />
              Decided
            </span>
          ),
      },
    ],
    [onReview],
  )

  const rows = data?.items ?? []
  const total = data?.total ?? 0
  const pageCount = data?.pages ?? 1

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      onSortingChange(next)
    },
    manualSorting: true,
    manualPagination: true,
    pageCount,
    getCoreRowModel: getCoreRowModel(),
  })

  const pageSize = data?.page_size ?? 5
  const showingFrom = total === 0 ? 0 : pageIndex * pageSize + 1
  const showingTo = Math.min(total, (pageIndex + 1) * pageSize)

  if (error) return <ErrorNote message={error} />
  if (loading && rows.length === 0) return <LoadingRows rows={5} />

  return (
    <>
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <colgroup>
            <col className="w-[14%]" />
            <col className="w-[20%]" />
            <col className="w-[29%]" />
            <col className="w-[19%]" />
            <col className="w-[18%]" />
          </colgroup>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-z-line/50 bg-white/[0.02]">
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={`h-[52px] px-4 pl-6 text-[13.5px] font-semibold text-white ${
                        header.column.getCanSort() ? 'cursor-pointer select-none' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getCanSort() &&
                          (sorted === 'asc' ? (
                            <ChevronUp className="h-3.5 w-3.5 text-z-cyan" strokeWidth={2.4} />
                          ) : sorted === 'desc' ? (
                            <ChevronDown className="h-3.5 w-3.5 text-z-cyan" strokeWidth={2.4} />
                          ) : null)}
                      </span>
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className="h-[52px] border-b border-white/[0.04] transition-colors last:border-0 odd:bg-white/[0.012] hover:bg-white/[0.035]"
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 align-middle first:pl-6">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[13px] text-z-muted">
                  No audit entries match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-auto flex h-[50px] items-center justify-between gap-2 border-t border-z-line/40 px-3 pl-4 sm:gap-3 sm:px-4 sm:pl-6">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="First page"
            onClick={() => onPageChange(0)}
            disabled={pageIndex === 0}
            className="grid h-[26px] w-[26px] place-items-center rounded-[6px] text-z-body/80 hover:bg-white/[0.06] hover:text-white disabled:opacity-35"
          >
            <ChevronsLeft className="h-[15px] w-[15px]" strokeWidth={2.2} />
          </button>
          <button
            type="button"
            aria-label="Previous page"
            onClick={() => onPageChange(Math.max(0, pageIndex - 1))}
            disabled={pageIndex === 0}
            className="grid h-[26px] w-[26px] place-items-center rounded-[6px] text-z-body/80 hover:bg-white/[0.06] hover:text-white disabled:opacity-35"
          >
            <ChevronLeft className="h-[15px] w-[15px]" strokeWidth={2.2} />
          </button>

          <span className="px-1 text-[12px] text-z-body sm:hidden">
            Page {pageIndex + 1} / {pageCount}
          </span>

          <span className="hidden items-center gap-1 sm:flex">
          {pageWindow(pageIndex + 1, pageCount).map((item, index) =>
            item === 'gap' ? (
              <span key={`gap-${index}`} className="px-1 text-[12.5px] text-z-muted">
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item - 1)}
                className={`grid h-[26px] min-w-[26px] place-items-center rounded-[6px] px-1.5 text-[12.5px] ${
                  item === pageIndex + 1
                    ? 'bg-z-blue font-semibold text-white shadow-[0_0_14px_rgba(30,144,255,0.5)]'
                    : 'text-z-body hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {item}
              </button>
            ),
          )}
          </span>

          <button
            type="button"
            aria-label="Next page"
            onClick={() => onPageChange(Math.min(pageCount - 1, pageIndex + 1))}
            disabled={pageIndex >= pageCount - 1}
            className="grid h-[26px] w-[26px] place-items-center rounded-[6px] text-z-body/80 hover:bg-white/[0.06] hover:text-white disabled:opacity-35"
          >
            <ChevronRight className="h-[15px] w-[15px]" strokeWidth={2.2} />
          </button>
        </div>

        <div className="shrink-0 text-[11.5px] text-z-muted sm:text-[12.5px]">
          <span className="hidden sm:inline">Showing </span>
          {showingFrom}-{showingTo} of {total}
          <span className="hidden sm:inline"> entries</span>
        </div>
      </div>
    </>
  )
}
