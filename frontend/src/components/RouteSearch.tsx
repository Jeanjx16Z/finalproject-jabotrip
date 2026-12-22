import { useRouteSearch } from '../hooks/useRouteSearch'
import { RouteResults } from './RouteResults'
import { SearchForm } from './SearchForm'

/** Form pencarian (menumpuk di tepi bawah hero) beserta hasilnya. */
export function RouteSearch() {
  const { state, search, retry } = useRouteSearch()
  return (
    <>
      <div className="relative z-10 mx-auto -mt-16 max-w-6xl px-4">
        <SearchForm busy={state.status === 'loading'} onSubmit={search} />
      </div>
      <RouteResults state={state} onRetry={retry} />
    </>
  )
}
