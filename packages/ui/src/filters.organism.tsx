import { Search, ChevronDown, LayoutGrid, List } from 'lucide-react'
interface FiltersProps {
  search: string
  sort: string
  isGrid: boolean
  isCompact: boolean
  onSearch: (search: string) => void
  onSort: (sort: string) => void
  onGrid: (isGrid: boolean) => void
}
export const Filters = ({ search, sort, isGrid, isCompact, onSearch, onSort, onGrid }: FiltersProps) => (
  <div className="row spread filters">
    <div className="search">
      <Search />
      <input
        className="video-search-input"
        placeholder="Search videos"
        aria-label="Search videos"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
    </div>
    <div className="row">
      <label className="sort">
        <select
          className="video-sort-select"
          aria-label="Sort videos"
          value={sort}
          onChange={(e) => onSort(e.target.value)}
        >
          <option>Newest</option>
          <option>Oldest</option>
          <option>Most played</option>
        </select>
        <ChevronDown />
      </label>
      {!isCompact && (
        <div className="switch">
          <button
            aria-label="Grid view"
            className={'grid-view-button ' + (isGrid ? 'selected' : '')}
            onClick={() => onGrid(true)}
          >
            <LayoutGrid />
          </button>
          <button
            aria-label="List view"
            className={'list-view-button ' + (!isGrid ? 'selected' : '')}
            onClick={() => onGrid(false)}
          >
            <List />
          </button>
        </div>
      )}
    </div>
  </div>
)
