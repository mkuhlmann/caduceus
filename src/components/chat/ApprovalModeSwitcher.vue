<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Check, ChevronDown, Shield, ShieldOff } from 'lucide-vue-next'
import { useResource } from '@/lib/resource'
import {
	APPROVAL_MODES,
	APPROVAL_MODE_HINTS,
	APPROVAL_MODE_LABELS,
	getApprovalMode,
	setApprovalMode,
	type ApprovalMode,
} from '@/lib/approval-mode'
import { useDialogs } from '@/stores/dialogs'
import { useToasts } from '@/stores/toast'

/**
 * The approval mode in the composer. It belongs to the bot, not the chat: a change holds for every chat with it, and
 * for Hermes Desktop too. Shown only once Hermes has said which mode is set.
 */
const props = defineProps<{ profile: string; name: string }>()
const dialogs = useDialogs()
const toasts = useToasts()
const { data: mode, mutate } = useResource(
	() => `approval-mode:${props.profile}`,
	() => getApprovalMode(props.profile),
)

const open = ref(false)
const busy = ref(false)
const root = ref<HTMLElement>()
const menu = ref<HTMLElement>()

async function pick(next: ApprovalMode) {
	close()
	if (next === mode.value || busy.value) return
	if (
		next === 'off' &&
		!(await dialogs.confirm({
			title: `Turn approvals off for ${props.name}?`,
			body: `${props.name} will run every command without asking, in all of its chats, until you turn approvals back on.`,
			action: 'Turn approvals off',
			danger: true,
		}))
	)
		return
	const profile = props.profile
	const before = mode.value
	busy.value = true
	mutate(() => next)
	try {
		const held = await setApprovalMode(profile, next)
		if (profile === props.profile) mutate(() => held)
		toasts.push(next === 'off' ? 'Approvals turned off' : `Approvals set to ${APPROVAL_MODE_LABELS[held]}`)
	} catch (e) {
		if (profile === props.profile) mutate(() => before)
		toasts.error(`Could not change the approval mode: ${(e as Error).message}`)
	} finally {
		busy.value = false
	}
}

function close() {
	open.value = false
}
function onDoc(e: MouseEvent) {
	if (root.value && !root.value.contains(e.target as Node)) close()
}
function onKey(e: KeyboardEvent) {
	if (e.key === 'Escape') close()
}
function unlisten() {
	document.removeEventListener('click', onDoc)
	document.removeEventListener('keydown', onKey)
}
watch(open, async (v) => {
	if (!v) return unlisten()
	setTimeout(() => open.value && document.addEventListener('click', onDoc))
	document.addEventListener('keydown', onKey)
	await nextTick()
	const el = menu.value
	;(el?.querySelector<HTMLElement>('[aria-checked="true"]') ?? el?.querySelector<HTMLElement>('button'))?.focus()
})
watch(
	() => props.profile,
	() => close(),
)
onBeforeUnmount(unlisten)
</script>

<template>
	<div v-if="mode" ref="root" class="relative min-w-0">
		<button
			type="button"
			class="btn-ghost h-8 max-w-full min-w-0 px-2"
			:class="mode === 'off' ? 'text-rose' : ''"
			:disabled="busy"
			aria-haspopup="menu"
			:aria-expanded="open"
			:aria-label="`Approvals: ${APPROVAL_MODE_LABELS[mode]}`"
			:title="`Approvals: ${APPROVAL_MODE_LABELS[mode]}. ${APPROVAL_MODE_HINTS[mode]}.`"
			@click="open = !open"
		>
			<ShieldOff v-if="mode === 'off'" :size="16" class="shrink-0" />
			<Shield v-else :size="16" class="shrink-0" />
			<span class="hidden min-w-0 truncate sm:inline">{{ APPROVAL_MODE_LABELS[mode] }}</span>
			<ChevronDown :size="14" class="shrink-0 text-ink-3" />
		</button>

		<Transition name="rise">
			<div
				v-if="open"
				ref="menu"
				class="absolute bottom-full left-0 z-30 mb-2 w-80 max-w-[calc(100vw-5rem)] rounded-lg border border-line bg-surface p-1 text-sm shadow-xl"
				role="menu"
				aria-label="Approvals"
			>
				<p class="px-2 pt-1.5 pb-1 text-xs text-ink-3">Approvals for every chat with {{ name }}</p>
				<button
					v-for="m in APPROVAL_MODES"
					:key="m"
					type="button"
					class="menu-item"
					role="menuitemradio"
					:aria-checked="mode === m"
					@click="pick(m)"
				>
					<span class="min-w-0 flex-1">
						<span class="block" :class="m === 'off' ? 'text-rose' : ''">{{ APPROVAL_MODE_LABELS[m] }}</span>
						<span class="block text-xs text-ink-3">{{ APPROVAL_MODE_HINTS[m] }}</span>
					</span>
					<Check :size="16" class="shrink-0" :class="mode === m ? '' : 'invisible'" />
				</button>
			</div>
		</Transition>
	</div>
</template>

<style scoped>
@reference "../../style.css";
.menu-item {
	@apply flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-2 focus-visible:bg-surface-2;
}
</style>
