/**
 * The agent's schedule: cycle times, the missed-cycle alert and the fallback cycle.
 * @stability unstable
 * @since 0.0.1
 */
import type { AgentSettings, Settings } from "@envoyos/tide-domain/settings/Settings"
import { Button } from "@envoyos/tide-ui/button"
import { ChoiceSelect } from "@envoyos/tide-ui/choice-select"
import { clockValue, parseClockValue } from "@envoyos/tide-ui/format"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { BellIcon, CalendarClockIcon, ClockIcon, PlusIcon, SparklesIcon, XIcon } from "@envoyos/tide-ui/icons"
import { Switch } from "@envoyos/tide-ui/switch"
import { SettingsRow } from "@envoyos/tide-ui/tide/settings/settings-section"
import { TimePicker } from "@envoyos/tide-ui/time-picker"
import { toast } from "@envoyos/tide-ui/toast"
import { useCallback, useMemo } from "react"

import { useSettingsChange } from "../hooks/useSettingsChange.ts"

const CLOCK = <ClockIcon />
const BELL = <BellIcon />
const WEEKLY = <CalendarClockIcon />
const SPARKLES = <SparklesIcon />
const ALERT_HOURS = [6, 8, 10, 12, 14, 18, 24, 36, 48] as const
const MOST_TIMES = 6
const WEEKLY_REVIEW = 18 * 60

function CycleTime({ index, time, count, onTime, onRemove }: {
  readonly index: number
  readonly time: string
  readonly count: number
  readonly onTime: (index: number, time: string) => void
  readonly onRemove: (index: number) => void
}) {
  const change = useCallback((minutes: number) => onTime(index, clockValue(minutes)), [index, onTime])
  const remove = useCallback(() => onRemove(index), [index, onRemove])

  return (
    <div className="flex items-center">
      <TimePicker
        value={parseClockValue(time) ?? null}
        onValueChange={change}
        size="sm"
        aria-label={`Cycle ${index + 1}`}
      />
      {count === 1 ?
        null :
        (
          <Button variant="ghost" size="icon-sm" aria-label={`Remove cycle ${index + 1}`} onClick={remove}>
            <XIcon aria-hidden="true" />
          </Button>
        )}
    </div>
  )
}

/**
 * When the agent's cycles run (T3 Code's automations are set to the same times, on the owner's clock), when to say a
 * cycle was missed, and whether the server's models fill in for a missed one. Each change saves at once.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function CycleSchedule({ saved }: { readonly saved: Settings }) {
  const { settings, change } = useSettingsChange(saved)
  const { agent } = settings
  const format = useFormat()

  const save = useCallback((next: AgentSettings, done: string) =>
    change({ agent: next }).then((saved) => {
      if (saved) toast.success({ title: done })
    }), [change])

  const setTime = useCallback((index: number, time: string) => {
    if (agent.cycleTimes[index] === time) return

    if (agent.cycleTimes.includes(time)) {
      toast.error({ title: "A cycle already runs at that time." })
      return
    }

    const times = agent.cycleTimes.map((each, at) => at === index ? time : each).toSorted()
    void save({ ...agent, cycleTimes: times }, "Cycle times saved")
  }, [agent, save])

  const removeTime = useCallback((index: number) => {
    void save({ ...agent, cycleTimes: agent.cycleTimes.filter((_, at) => at !== index) }, "Cycle times saved")
  }, [agent, save])

  const addTime = useCallback(() => {
    const free = Array.from({ length: 24 }, (_, hour) => clockValue(hour * 60)).find((time) =>
      !agent.cycleTimes.includes(time)
    )

    if (free !== undefined) {
      void save({ ...agent, cycleTimes: [...agent.cycleTimes, free].toSorted() }, "Cycle times saved")
    }
  }, [agent, save])

  const hoursMenu = useMemo(
    () =>
      [...new Set([...ALERT_HOURS, agent.missedCycleAlertHours])].toSorted((a, b) => a - b).map((hours) =>
        [String(hours), `${hours} hours`] as const
      ),
    [agent.missedCycleAlertHours]
  )

  const setHours = useCallback((hours: string) => {
    void save({ ...agent, missedCycleAlertHours: Number(hours) }, "Saved")
  }, [agent, save])

  const setFallback = useCallback((on: boolean) => {
    void save({ ...agent, fallbackCycle: on }, on ? "The fallback is on" : "The fallback is off")
  }, [agent, save])

  return (
    <>
      <SettingsRow
        icon={CLOCK}
        title="Cycle times"
        description={
          <>
            Runs <code className="font-mono text-[13px]">/tide-cycle</code>.
          </>
        }
        stack
      >
        <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {agent.cycleTimes.map((time, index) => (
            <CycleTime
              key={index}
              index={index}
              time={time}
              count={agent.cycleTimes.length}
              onTime={setTime}
              onRemove={removeTime}
            />
          ))}
          {agent.cycleTimes.length >= MOST_TIMES ?
            null :
            (
              <Button variant="ghost" size="sm" aria-label="Add a cycle time" onClick={addTime}>
                <PlusIcon aria-hidden="true" />
                Add
              </Button>
            )}
        </div>
      </SettingsRow>
      <SettingsRow
        icon={WEEKLY}
        title="Weekly review"
        description={
          <>
            Runs <code className="font-mono text-[13px]">/tide-weekly</code>.
          </>
        }
      >
        <span className="text-sm text-fg-muted tabular">{`Sunday ${format.clock(WEEKLY_REVIEW)}`}</span>
      </SettingsRow>
      <SettingsRow icon={BELL} title="Alert me after a missed cycle">
        <ChoiceSelect
          label="Hours"
          value={String(agent.missedCycleAlertHours)}
          choices={hoursMenu}
          onChange={setHours}
        />
      </SettingsRow>
      <SettingsRow
        icon={SPARKLES}
        title="Fallback cycle"
        description="tide suggests replies itself when a cycle is missed."
      >
        <Switch aria-label="Fallback cycle" checked={agent.fallbackCycle} onCheckedChange={setFallback} />
      </SettingsRow>
    </>
  )
}
