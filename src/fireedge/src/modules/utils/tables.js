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
  LEGACY_MATCH_LABELS,
  NUMERIC_OPERATOR_KINDS,
  TEMPLATE_FILTER_OPERATORS,
  T,
} from '@ConstantsModule'

export const TEMPLATE_FILTERS_KEY = 'templateAttributes'

const VM_POOL_QUERY_OPERATORS = new Set(['=', '==', '!=', '>', '<', '>=', '<='])
const VM_POOL_VECTOR_PATHS = new Set([
  'MONITORING/DISK_SIZE',
  'TEMPLATE/DISK',
  'TEMPLATE/INPUT',
  'TEMPLATE/NIC',
  'TEMPLATE/NUMA_NODE',
  'TEMPLATE/PCI',
  'TEMPLATE/SCHED_ACTION',
  'TEMPLATE/SNAPSHOT',
  'HISTORY_RECORDS/HISTORY',
  'SNAPSHOTS',
  'SNAPSHOTS/SNAPSHOT',
  'BACKUPS/BACKUP_IDS/ID',
])

const getColumnId = ({ id, accessorKey } = {}) => id ?? accessorKey

const getColumnValue = (row, { accessorFn, accessorKey } = {}) =>
  accessorFn?.(row) ??
  accessorKey?.split('.').reduce((value, key) => value?.[key], row)

const getColumnFilterValue = (row, column) =>
  column?.filterAccessorFn?.(row) ?? getColumnValue(row, column)

const normalizeKey = (value) =>
  String(value ?? '')
    .replace(/[-_.\s]/g, '')
    .toLowerCase()

const FILTER_ALIASES = {
  group: ['gname'],
  label: ['labels', 'templatelabels'],
  locked: ['lock'],
  owner: ['uname'],
  zone: ['zoneid'],
}

const getColumnFilterKeys = ({ id, accessorKey } = {}) => {
  const accessorParts = accessorKey?.split('.') ?? []
  const keys = [id, accessorKey, accessorParts[accessorParts.length - 1]]
    .filter(Boolean)
    .map(normalizeKey)

  Object.entries(FILTER_ALIASES).forEach(([filterKey, aliases]) => {
    if (aliases.some((alias) => keys.includes(normalizeKey(alias)))) {
      keys.push(normalizeKey(filterKey))
    }
  })

  return [...new Set(keys)]
}

const isFilterEnabled = (column, filters = {}) => {
  if (filters === true) return true

  const filterKeys = getColumnFilterKeys(column)
  const isLabelColumn = filterKeys.includes(normalizeKey('label'))

  if (isLabelColumn && filters?.label !== false && filters?.labels !== false) {
    return true
  }

  const activeFilters = Object.entries(filters ?? {})
    .filter(([, enabled]) => enabled === true)
    .map(([key]) => normalizeKey(key))

  return filterKeys.some((key) => activeFilters.includes(key))
}

const normalizeSortValue = (value) => {
  if (value == null) return ''
  if (typeof value !== 'object') return value
  if (value instanceof Date) return value.getTime()
  if (Array.isArray(value)) return value.map(normalizeSortValue).join(' ')

  return Object.values(value).map(normalizeSortValue).join(' ')
}

const isNumeric = (value) =>
  value !== '' && value !== null && value !== undefined && !Number.isNaN(+value)

const compareValues = (a, b, sortType) => {
  const valueA = normalizeSortValue(a)
  const valueB = normalizeSortValue(b)

  if (sortType === 'number' || (isNumeric(valueA) && isNumeric(valueB))) {
    return (+valueA || 0) - (+valueB || 0)
  }

  return String(valueA).localeCompare(String(valueB), undefined, {
    numeric: true,
    sensitivity: 'base',
  })
}

const normalizeFilterValues = (value) => {
  if (value === undefined || value === null || value === '') return []
  if (Array.isArray(value)) return value.flatMap(normalizeFilterValues)
  if (typeof value === 'object') return [JSON.stringify(value)]

  return [value]
}

const escapeRegularExpression = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const getTemplateValue = (resource, path) => {
  const parts = String(path ?? '')
    .split(/[./]/)
    .filter(Boolean)

  const visit = (value, index) => {
    if (Array.isArray(value)) {
      return value.flatMap((item) => visit(item, index))
    }

    if (index >= parts.length) return normalizeFilterValues(value)
    if (value == null || typeof value !== 'object') return []

    return visit(value?.[parts[index]], index + 1)
  }

  return visit(resource, 0)
}

const isValidRegularExpression = (pattern, flags) => {
  try {
    RegExp(pattern, flags)

    return true
  } catch (error) {
    return false
  }
}

const normalizeTemplateFilterOperator = (
  operator,
  index,
  filterType,
  fallbackPattern,
  fallbackFlags
) => {
  const defaultKind = filterType === 'number' ? 'between' : 'text'
  const kind =
    filterType === 'number' && NUMERIC_OPERATOR_KINDS.has(operator?.kind)
      ? operator.kind
      : defaultKind
  const id = String(operator?.id ?? `${kind}-${index}`).trim()
  const label = String(operator?.label ?? id).trim()
  const pattern = String(operator?.pattern ?? fallbackPattern ?? '').trim()
  const flags = String(operator?.flags ?? fallbackFlags ?? '')
    .replace(/[gy]/g, '')
    .trim()
  const testPattern =
    filterType === 'text' ? pattern.replaceAll('{{value}}', '') : pattern
  const queryOperators = (
    Array.isArray(operator?.queryOperators) ? operator.queryOperators : []
  ).filter((queryOperator) => VM_POOL_QUERY_OPERATORS.has(queryOperator))

  if (
    !id ||
    !label ||
    !pattern ||
    (filterType === 'text' && !pattern.includes('{{value}}')) ||
    !isValidRegularExpression(testPattern, flags)
  ) {
    return null
  }

  return { id, label, kind, pattern, flags, queryOperators }
}

/**
 * Normalize administrator-configured VM template filters.
 *
 * Text operator patterns must contain `{{value}}`, which is replaced with the
 * escaped value entered by the user. Numeric operator patterns constrain the
 * VM attribute and user input before comparing their numeric values.
 *
 * @param {Array} filters - Raw server configuration
 * @param {object} defaultOperators - Operators used when none are configured
 * @param {boolean} forceDefaultOperators - Ignore per-filter operators
 * @returns {Array} Valid template filter definitions
 */
export const normalizeTemplateFilters = (
  filters = [],
  defaultOperators = TEMPLATE_FILTER_OPERATORS,
  forceDefaultOperators = false
) => {
  const ids = new Set()

  return (Array.isArray(filters) ? filters : [])
    .map((filter) => {
      const path = String(filter?.path ?? '').trim()
      const id = String(filter?.id ?? path).trim()
      const label = String(filter?.label ?? id).trim()
      const type = filter?.type === 'number' ? 'number' : 'text'
      const repeatable =
        filter?.repeatable ??
        [...VM_POOL_VECTOR_PATHS].some(
          (vectorPath) =>
            path === vectorPath || path.startsWith(`${vectorPath}/`)
        )
      const legacyMatch = type === 'number' ? 'range' : filter?.match ?? 'regex'
      const configuredOperators = forceDefaultOperators
        ? defaultOperators[type]
        : Array.isArray(filter?.operators)
        ? filter.operators
        : filter?.pattern
        ? [
            {
              id: legacyMatch,
              label: LEGACY_MATCH_LABELS[legacyMatch] ?? legacyMatch,
              kind: type === 'number' ? 'between' : 'text',
            },
          ]
        : defaultOperators[type]
      const operatorIds = new Set()
      const operators = configuredOperators
        .map((operator, index) =>
          normalizeTemplateFilterOperator(
            operator,
            index,
            type,
            filter?.pattern,
            filter?.flags
          )
        )
        .filter(
          (operator) =>
            operator &&
            !(type === 'number' && repeatable && operator.kind === 'between') &&
            !operatorIds.has(operator.id) &&
            operatorIds.add(operator.id)
        )

      if (!id || !path || !label || ids.has(id) || !operators.length) {
        return null
      }

      ids.add(id)

      return { id, label, path, type, operators }
    })
    .filter(Boolean)
}

/**
 * Resolve the configured operator selected by a template filter rule.
 *
 * @param {object} rule - User-provided rule values
 * @param {object} filter - Configured filter definition
 * @returns {object|undefined} Selected operator
 */
export const getTemplateFilterOperator = (rule, filter) => {
  const operators = filter?.operators ?? []
  const operatorId = rule?.operator ?? operators[0]?.id

  return operators.find(({ id }) => id === operatorId)
}

/**
 * Get validation errors associated with individual rule controls.
 *
 * @param {object} rule - User-provided rule values
 * @param {object} filter - Configured filter definition
 * @returns {object} Errors keyed by control name
 */
export const getTemplateFilterFieldErrors = (rule, filter) => {
  if (!filter) return { attribute: T.ChooseAnAttributeValidation }

  const operator = getTemplateFilterOperator(rule, filter)
  if (!operator) return { operator: T.ChooseAnOperatorValidation }

  if (filter.type === 'number' && operator.kind === 'between') {
    const minimum = String(rule?.minimum ?? '').trim()
    const maximum = String(rule?.maximum ?? '').trim()
    const errors = {}

    if (!minimum) errors.minimum = T.MinimumRequired
    else if (!Number.isFinite(Number(minimum))) {
      errors.minimum = T.MinimumMustBeNumber
    } else if (!new RegExp(operator.pattern, operator.flags).test(minimum)) {
      errors.minimum = T.MinimumInvalidConfiguredFormat
    }

    if (!maximum) errors.maximum = T.MaximumRequired
    else if (!Number.isFinite(Number(maximum))) {
      errors.maximum = T.MaximumMustBeNumber
    } else if (!new RegExp(operator.pattern, operator.flags).test(maximum)) {
      errors.maximum = T.MaximumInvalidConfiguredFormat
    }

    if (
      !errors.minimum &&
      !errors.maximum &&
      Number(minimum) > Number(maximum)
    ) {
      errors.minimum = T.MinimumMustNotExceedMaximum
      errors.maximum = T.MaximumMustNotBeBelowMinimum
    }

    return errors
  }

  const value = String(rule?.value ?? '').trim()
  if (!value) return { value: T.FilterValueRequired }

  if (operator.queryOperators.length && value.includes('&')) {
    return { value: T.FilterValueCannotContainAmpersand }
  }

  if (filter.type === 'number' && !Number.isFinite(Number(value))) {
    return { value: T.FilterValueMustBeNumber }
  }

  if (
    filter.type === 'number' &&
    !new RegExp(operator.pattern, operator.flags).test(value)
  ) {
    return { value: T.FilterValueInvalidConfiguredFormat }
  }

  return {}
}

/**
 * Get a validation error for a VM template filter rule.
 *
 * @param {object} rule - User-provided rule values
 * @param {object} filter - Configured filter definition
 * @returns {string|undefined} Validation message
 */
export const getTemplateFilterError = (rule, filter) => {
  const [error] = Object.values(getTemplateFilterFieldErrors(rule, filter))

  return error
}

/**
 * Filter resources by configured VM template attribute rules.
 *
 * @param {Array} data - VM rows
 * @param {Array} rules - User-provided template filter rules
 * @param {Array} filters - Configured filter definitions
 * @returns {Array} Filtered VM rows
 */
export const filterByTemplateAttributes = (
  data = [],
  rules = [],
  filters = []
) => {
  const configuredById = new Map(filters.map((filter) => [filter.id, filter]))
  const validRules = (Array.isArray(rules) ? rules : []).filter(
    (rule) =>
      configuredById.has(rule?.id) &&
      !getTemplateFilterError(rule, configuredById.get(rule.id))
  )

  if (!validRules.length) return data

  return data.filter((resource) =>
    validRules.every((rule) => {
      const filter = configuredById.get(rule.id)
      const operator = getTemplateFilterOperator(rule, filter)
      const values = getTemplateValue(resource, filter.path)

      if (filter.type === 'number') {
        const configuredPattern = new RegExp(operator.pattern, operator.flags)

        if (operator.kind === 'not_equals') {
          return !values.some(
            (value) =>
              configuredPattern.test(String(value)) &&
              Number.isFinite(Number(value)) &&
              Number(value) === Number(rule.value)
          )
        }

        return values.some((value) => {
          const stringValue = String(value)
          const numericValue = Number(value)

          if (
            !configuredPattern.test(stringValue) ||
            !Number.isFinite(numericValue)
          ) {
            return false
          }

          if (operator.kind === 'between') {
            return (
              numericValue >= Number(rule.minimum) &&
              numericValue <= Number(rule.maximum)
            )
          }

          if (operator.kind === 'greater_or_equal') {
            return numericValue >= Number(rule.value)
          }

          if (operator.kind === 'less_or_equal') {
            return numericValue <= Number(rule.value)
          }

          if (operator.kind === 'greater_than') {
            return numericValue > Number(rule.value)
          }

          if (operator.kind === 'less_than') {
            return numericValue < Number(rule.value)
          }

          return numericValue === Number(rule.value)
        })
      }

      const interpolatedPattern = operator.pattern.replaceAll(
        '{{value}}',
        escapeRegularExpression(String(rule.value).trim())
      )

      return values.some((value) =>
        new RegExp(interpolatedPattern, operator.flags).test(String(value))
      )
    })
  )
}

const getVmPoolJsonPath = (path) => {
  const parts = String(path ?? '')
    .split(/[./]/)
    .filter(Boolean)

  if (
    !parts.length ||
    parts.some((part) => !/^[A-Za-z0-9_]+(?:\[\*\])?$/.test(part))
  ) {
    return undefined
  }

  const currentPath = []
  const jsonParts = parts.map((part) => {
    currentPath.push(part.replace(/\[\*\]$/, ''))

    return VM_POOL_VECTOR_PATHS.has(currentPath.join('/')) &&
      !part.endsWith('[*]')
      ? `${part}[*]`
      : part
  })

  return ['VM', ...jsonParts].join('.')
}

/**
 * Build the JSON search expression accepted by one.vmpool.info/infoextended.
 * Conditions are joined with AND by OpenNebula. This is intentionally VM-only;
 * other resources continue using client-side template filtering.
 *
 * @param {Array} rules - Applied advanced-filter rules
 * @param {Array} filters - Normalized VM filter definitions
 * @returns {string} XML-RPC VM pool search expression
 */
export const getVmPoolFilterQuery = (rules = [], filters = []) => {
  const configuredById = new Map(filters.map((filter) => [filter.id, filter]))

  return (Array.isArray(rules) ? rules : [])
    .flatMap((rule) => {
      const filter = configuredById.get(rule?.id)
      if (!filter || getTemplateFilterError(rule, filter)) return []

      const operator = getTemplateFilterOperator(rule, filter)
      const path = getVmPoolJsonPath(filter.path)
      if (!path || !operator?.queryOperators?.length) return []

      const values =
        filter.type === 'number' && operator.kind === 'between'
          ? [rule.minimum, rule.maximum]
          : operator.queryOperators.map(() => rule.value)

      return operator.queryOperators.map(
        (queryOperator, index) =>
          `${path}${queryOperator}${String(values[index]).trim()}`
      )
    })
    .join('&')
}

/**
 * Build active-filter labels for VM template rules.
 *
 * @param {Array} rules - Applied rules
 * @param {Array} filters - Configured filter definitions
 * @returns {Array} Active filter labels
 */
export const getActiveTemplateFilters = (rules = [], filters = []) => {
  const configuredById = new Map(filters.map((filter) => [filter.id, filter]))

  return (Array.isArray(rules) ? rules : []).flatMap((rule) => {
    const filter = configuredById.get(rule?.id)
    if (!filter || getTemplateFilterError(rule, filter)) return []

    const operator = getTemplateFilterOperator(rule, filter)

    const value =
      filter.type === 'number' && operator.kind === 'between'
        ? `${rule.minimum}–${rule.maximum}`
        : String(rule.value)

    return [
      {
        id: `${TEMPLATE_FILTERS_KEY}:${rule.id}`,
        label: `${filter.label} ${operator.label}: ${value}`,
      },
    ]
  })
}

const getFilterOptionText = (value) => {
  if (typeof value === 'boolean') return value ? T.Yes : T.No

  return String(value)
}

/**
 * @param {object|string|number} option - Filter option
 * @returns {string|number} Option value
 */
export const getOptionValue = (option) =>
  typeof option === 'object' ? option?.value ?? option?.text : option

/**
 * @param {object|string|number} option - Filter option
 * @returns {string|number} Option text
 */
export const getOptionText = (option) =>
  typeof option === 'object' ? option?.text : option

/**
 * @param {object} values - Filter values
 * @returns {object} Values without empty entries
 */
export const cleanFilterValues = (values = {}) =>
  typeof values === 'object' && !Array.isArray(values)
    ? Object.fromEntries(
        Object.entries(values).filter(
          ([, value]) => value !== undefined && value !== null && value !== ''
        )
      )
    : {}

/**
 * @param {object} values - Filter values
 * @param {string} id - Filter identifier
 * @returns {string|number|undefined} Filter value
 */
export const getFilterValue = (values, id) =>
  typeof values === 'object' && !Array.isArray(values)
    ? values?.[id]
    : undefined

/**
 * @param {object} filter - Filter definition
 * @returns {object} Empty all option
 */
export const getAllFilterOption = (filter) => ({
  text: filter.allText ?? `${T.All} ${filter.label}`,
  value: '',
})

/**
 * @param {Array} filters - Filter definitions
 * @param {object} values - Applied values
 * @returns {Array} Active filter labels
 */
export const getActiveFilters = (filters = [], values = {}) => {
  const filterValues =
    typeof values === 'object' && !Array.isArray(values) ? values : {}

  return filters
    .map((filter) => {
      const value = filterValues?.[filter.id]
      if (value === undefined || value === null || value === '') return null

      const option = filter.options?.find(
        (filterOption) => String(getOptionValue(filterOption)) === String(value)
      )

      return {
        id: filter.id,
        label: `${filter.label}: ${getOptionText(option) ?? value}`,
      }
    })
    .filter(Boolean)
}

const getSortValue = (sortExpression) =>
  Array.isArray(sortExpression)
    ? sortExpression?.[0]?.id
    : typeof sortExpression === 'object'
    ? sortExpression?.value
    : sortExpression

const getSortDesc = (sortExpression) =>
  Array.isArray(sortExpression)
    ? !!sortExpression?.[0]?.desc
    : typeof sortExpression === 'object'
    ? !!sortExpression?.desc
    : false

const getSortColumn = (columns, value) =>
  columns?.find((column) => {
    const columnId = getColumnId(column)

    return (
      value != null &&
      (String(columnId) === String(value) ||
        String(column?.accessorKey) === String(value))
    )
  })

/**
 * @param {Array} columns - List of table column definitions
 * @returns {Array} - Sort options
 */
export const getTableSortOptions = (columns = []) =>
  columns
    .filter(
      (column) =>
        column?.enableSorting !== false &&
        column?.header &&
        (column?.accessorKey || column?.accessorFn)
    )
    .map((column) => ({
      text: column.header,
      value: getColumnId(column),
    }))

/**
 * @param {Array} data - Rows to sort
 * @param {object} sortExpression - Sort expression
 * @param {Array} columns - Column definitions
 * @returns {Array} - Sorted rows
 */
export const sortTableData = (data = [], sortExpression, columns = []) => {
  const rows = data ?? []
  const sortValue = getSortValue(sortExpression)
  const sortColumn = getSortColumn(columns, sortValue)

  if (!sortColumn) return rows

  const sortDesc = getSortDesc(sortExpression)

  return [...rows].sort((rowA, rowB) => {
    const result = compareValues(
      getColumnValue(rowA, sortColumn),
      getColumnValue(rowB, sortColumn),
      sortColumn?.sortType
    )

    return sortDesc ? -result : result
  })
}

/**
 * @param {Array} data - Rows to build filter options from
 * @param {object|boolean} filters - Filters enabled in the resource view, or true for all columns
 * @param {Array} columns - Column definitions
 * @returns {Array} - Filter options
 */
export const getTableFilterOptions = (data = [], filters = {}, columns = []) =>
  columns
    .filter(
      (column) =>
        column?.header &&
        column?.enableColumnFilter !== false &&
        (column?.accessorKey || column?.accessorFn) &&
        isFilterEnabled(column, filters)
    )
    .map((column) => {
      const options = []

      data?.forEach((row) => {
        normalizeFilterValues(getColumnFilterValue(row, column)).forEach(
          (value) => {
            const stringValue = String(value)

            if (
              !options.some((option) => String(option.value) === stringValue)
            ) {
              options.push({ text: getFilterOptionText(value), value })
            }
          }
        )
      })

      return {
        id: getColumnId(column),
        label: column.header,
        options: options.sort((optionA, optionB) =>
          String(optionA.text).localeCompare(String(optionB.text), undefined, {
            numeric: true,
            sensitivity: 'base',
          })
        ),
        getValue: (row) => getColumnFilterValue(row, column),
      }
    })

/**
 * @param {Array} data - Rows to filter
 * @param {object} filterExpression - Active filter expression
 * @param {Array} filterOptions - Available filter definitions
 * @returns {Array} - Filtered rows
 */
export const filterTableData = (
  data = [],
  filterExpression = {},
  filterOptions = []
) => {
  const filters =
    typeof filterExpression === 'object' && !Array.isArray(filterExpression)
      ? filterExpression
      : {}

  return filterOptions.reduce((rows, filter) => {
    const value = filters?.[filter.id]
    if (value === undefined || value === null || value === '') return rows

    return rows?.filter((row) =>
      normalizeFilterValues(filter.getValue(row)).some(
        (filterValue) => String(filterValue) === String(value)
      )
    )
  }, data)
}

/**
 * @param {Array} [columns=[]] - List of table column definitions
 * @param {Function} useQuery - RTK data fetching function
 * @param {object} tableOptions - Table descriptor options
 * @param {string} tableOptions.dataCy - Cypress selector prefix
 * @returns {object} - Table descriptor
 */
export const createTable = (columns = [], useQuery, tableOptions = {}) => {
  const { dataCy } = tableOptions

  return {
    dataCy,
    columns: (override) => override ?? columns,
    sortOptions: (override) => getTableSortOptions(override ?? columns),
    sortData: (data, sortExpression, override) =>
      sortTableData(data, sortExpression, override ?? columns),
    filterOptions: (data, filters, override, extraColumns = []) =>
      getTableFilterOptions(data, filters, [
        ...(override ?? columns),
        ...extraColumns,
      ]),
    filterData: filterTableData,
    useData: (args, options) => useQuery(args, options),
  }
}
