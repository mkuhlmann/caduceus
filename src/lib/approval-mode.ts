import { rpc } from './rpc'

/**
 * How a bot handles commands that need approval (`approvals.mode`, one setting per profile, shared with Hermes
 * Desktop): ask every time, let a second model judge the risk and ask only when it refuses, or never ask.
 */
export type ApprovalMode = 'manual' | 'smart' | 'off'

export const APPROVAL_MODES: ApprovalMode[] = ['manual', 'smart', 'off']

export const APPROVAL_MODE_LABELS: Record<ApprovalMode, string> = { manual: 'Manual', smart: 'Smart', off: 'Off' }

export const APPROVAL_MODE_HINTS: Record<ApprovalMode, string> = {
	manual: 'Asks you before every command that needs approval',
	smart: 'A second model judges each command and asks you only about the risky ones',
	off: 'Runs every command without asking',
}

/** What Hermes reports, as one of the modes; anything else reads as manual, as in Hermes. */
export function approvalMode(value: unknown): ApprovalMode {
	const v = String(value ?? '')
		.trim()
		.toLowerCase()
	return (APPROVAL_MODES as string[]).includes(v) ? (v as ApprovalMode) : 'manual'
}

const scope = (profile: string) => (profile === 'default' ? {} : { profile })

export async function getApprovalMode(profile: string): Promise<ApprovalMode> {
	const r = await rpc<{ value?: string }>('config.get', { ...scope(profile), key: 'approvals.mode' })
	return approvalMode(r?.value)
}

/** Set the mode and return the one Hermes holds afterwards. */
export async function setApprovalMode(profile: string, mode: ApprovalMode): Promise<ApprovalMode> {
	const r = await rpc<{ value?: string }>('config.set', { ...scope(profile), key: 'approvals.mode', value: mode })
	return approvalMode(r?.value)
}
