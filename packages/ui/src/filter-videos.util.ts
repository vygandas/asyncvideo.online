import type { Video } from '@asyncvideo/contracts/video.model'
export const filterVideos = (
  videoList: Video[],
  pendingIdList: string[],
  search: string,
  sort: string,
) => {
  const pendingIds = new Set(pendingIdList)
  const query = search.trim().toLowerCase()
  const resultList = videoList.filter(
    (video) => !pendingIds.has(video.id) && video.title.toLowerCase().includes(query),
  )
  if (sort === 'Oldest') return resultList.reverse()
  if (sort === 'Most played') return resultList.sort((left, right) => right.views - left.views)
  return resultList
}
