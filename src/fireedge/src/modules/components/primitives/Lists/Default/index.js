/* ------------------------------------------------------------------------- *
 * Copyright 2002-2026, OpenNebula Project, OpenNebula Systems               *
 *                                                                           *
 * Licensed under the Apache License, Version 2.0 (the "License"); you may   *
 * not use this file except in compliance with the License. You may obtain   *
 * a copy of the License at                                                  *
 *                                                                           *
 * http://www.apache.org/licenses/LICENSE-2.0                                *
 *                                                                           *
 * Unless required by applicable law or agreed to in writing, software       *
 * distributed under the License is distributed on an "AS IS" BASIS,         *
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.  *
 * See the License for the specific language governing permissions and       *
 * limitations under the License.                                            *
 * ------------------------------------------------------------------------- */

import {
  Component,
  forwardRef,
  useMemo,
  isValidElement,
  createElement,
  Children,
  useEffect,
  useRef,
} from 'react'
import PropTypes from 'prop-types'
import {
  List as MUIList,
  Typography,
  Box,
  Stack,
  useTheme,
} from '@mui/material'
import { getStyles } from '@modules/components/primitives/Lists/Default/styles'
import { SkeletonLoading } from '@modules/components/primitives/Loaders'
import { v4 as uuidv4 } from 'uuid'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useTranslation } from '@ProvidersModule'

/**
 * @param {object} opts - Params
 * @returns {Component} - Custom MUI List component
 */
export const List = forwardRef(
  (
    {
      type = 'ordered',
      title = '',
      children,
      items,
      renderItem,
      sorter = (arr) => [...arr].sort((a, b) => a - b),
      isRowIndicatorDisabled = false,
      isLoading = false,
      skeletonRows = 5,
      getItemId,
      highlightedItemId,
      onVisibleItemIdsChange,
      ...opts
    },
    ref
  ) => {
    const { translate } = useTranslation()
    const muiTheme = useTheme()
    const skeletonHeight = muiTheme.scale[1600]
    const parentRef = useRef(null)
    const listId = useMemo(() => uuidv4(), [])
    const isOrdered = type === 'ordered'

    const renderElement = (element) =>
      isValidElement(element)
        ? element
        : typeof element === 'function'
        ? createElement(element)
        : element

    const mChildren = useMemo(() => {
      if (isLoading) return Array.from({ length: skeletonRows })
      if (items) return items
      const arr = Children.toArray(children)

      return isOrdered ? sorter(arr) : arr
    }, [children, items, isLoading, skeletonRows])

    const virtualizer = useVirtualizer({
      count: mChildren?.length,
      getScrollElement: () => parentRef.current,
      estimateSize: () => (isLoading ? skeletonHeight : 64),
      overscan: 5,
    })
    const visibleItemIds = isLoading
      ? []
      : virtualizer
          .getVirtualItems()
          .map(({ index }) => getItemId?.(mChildren[index]))
          .filter((id) => id !== undefined && id !== null)
    const visibleItemIdsKey = visibleItemIds.join(',')
    const highlightedIndex =
      isLoading || highlightedItemId == null
        ? -1
        : mChildren.findIndex(
            (item) => String(getItemId?.(item)) === highlightedItemId
          )

    useEffect(() => {
      if (highlightedIndex < 0) return

      virtualizer.scrollToIndex(highlightedIndex, { align: 'start' })
    }, [highlightedIndex, highlightedItemId, virtualizer])

    useEffect(() => {
      if (!onVisibleItemIdsChange) return

      onVisibleItemIdsChange(visibleItemIds)
    }, [onVisibleItemIdsChange, visibleItemIdsKey])

    return (
      <Box sx={(theme) => getStyles({ theme, type })}>
        {title && (
          <Typography className="list-header">{translate(title)}</Typography>
        )}
        <MUIList className="list-container" ref={parentRef}>
          <Box
            className="list-virtual-container"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((virtualItem) => (
              <Stack
                direction="row"
                key={`${listId}-item-${virtualItem.index}`}
                className={`list-item${
                  virtualItem.index === highlightedIndex ? ' highlighted' : ''
                }`}
                ref={isLoading ? null : virtualizer.measureElement}
                data-index={virtualItem.index}
                style={{ transform: `translateY(${virtualItem.start}px)` }}
              >
                {!isRowIndicatorDisabled && (
                  <Box className="row-indicator">
                    {isOrdered && !isLoading ? virtualItem.index + 1 : null}
                  </Box>
                )}
                <SkeletonLoading
                  loading={isLoading}
                  width="100%"
                  height={skeletonHeight}
                  borderRadius="none"
                >
                  {renderItem && !isLoading
                    ? renderItem(mChildren[virtualItem.index])
                    : renderElement(mChildren[virtualItem.index])}
                </SkeletonLoading>
              </Stack>
            ))}
          </Box>
        </MUIList>
      </Box>
    )
  }
)

List.propTypes = {
  type: PropTypes.string,
  title: PropTypes.string,
  isRowIndicatorDisabled: PropTypes.bool,
  children: PropTypes.array,
  items: PropTypes.array,
  renderItem: PropTypes.func,
  sorter: PropTypes.func,
  isLoading: PropTypes.bool,
  skeletonRows: PropTypes.number,
  getItemId: PropTypes.func,
  highlightedItemId: PropTypes.string,
  onVisibleItemIdsChange: PropTypes.func,
}

List.displayName = 'List'
