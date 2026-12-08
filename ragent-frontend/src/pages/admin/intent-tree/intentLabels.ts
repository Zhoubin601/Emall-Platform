export const LEVEL_OPTIONS = [
  {
    value: 0,
    label: 'DOMAIN',
    description: '顶层领域'
  },
  {
    value: 1,
    label: 'CATEGORY',
    description: '业务分类'
  },
  {
    value: 2,
    label: 'TOPIC',
    description: '具体主题'
  }
]
export const KIND_OPTIONS = [
  {
    value: 0,
    label: 'KB',
    description: '知识库检索'
  },
  {
    value: 1,
    label: 'SYSTEM',
    description: '系统交互'
  },
  {
    value: 2,
    label: 'MCP',
    description: '工具调用'
  }
]

export const resolveLevelLabel = (value?: number | null) =>
  LEVEL_OPTIONS.find((option) => option.value === (value ?? 0))?.label ?? 'UNKNOWN'
export const resolveKindLabel = (value?: number | null) =>
  KIND_OPTIONS.find((option) => option.value === (value ?? 0))?.label ?? 'UNKNOWN'
export const resolveKindBadge = (value?: number | null) => {
  const label = resolveKindLabel(value)
  if (label === 'MCP') return 'default'
  if (label === 'SYSTEM') return 'secondary'
  return 'outline'
}
