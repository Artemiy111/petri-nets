'use client'

import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n, type MessageKey } from '@/lib/i18n'
import type { LabelPosition } from '@/lib/petri-net'

const POSITIONS: LabelPosition[] = ['top', 'right', 'bottom', 'left']

const POSITION_KEYS: Record<LabelPosition, MessageKey> = {
  top: 'positionTop',
  right: 'positionRight',
  bottom: 'positionBottom',
  left: 'positionLeft',
}

interface LabelPositionSelectProps {
  value: LabelPosition
  onChange: (value: LabelPosition) => void
}

export default function LabelPositionSelect({ value, onChange }: LabelPositionSelectProps) {
  const { t } = useI18n()
  const items = POSITIONS.map((position) => ({
    value: position,
    label: t(POSITION_KEYS[position]),
  }))

  return (
    <div className="grid grid-cols-4 items-center gap-4">
      <Label htmlFor="labelPosition" className="text-right">
        {t('labelPosition')}
      </Label>
      <Select
        items={items}
        value={value}
        onValueChange={(position) => onChange(position as LabelPosition)}
      >
        <SelectTrigger id="labelPosition" className="col-span-3 w-full">
          <SelectValue placeholder={t('selectPosition')} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
