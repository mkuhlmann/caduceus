<script setup lang="ts">
import { computed, ref } from 'vue'
import { Eye, EyeOff, KeyRound } from 'lucide-vue-next'
import type { CredentialStep } from '@/lib/turns'

/**
 * A masked value a tool waits on: a login to save in Hermes' vault, a sign-in code, a master password, a sudo password
 * or a skill's secret. What is typed goes to Hermes when sent and is cleared here; the agent never sees it.
 */
const props = defineProps<{ step: CredentialStep; send?: (value: string | null) => Promise<void> }>()

const identifier = ref('')
const secret = ref('')
const shown = ref(false)
const sending = ref(false)

const open = computed(() => !props.step.outcome && !!props.send)
const text = (k: string) => {
	const v = props.step.params[k]
	return typeof v === 'string' ? v.trim() : ''
}

/** What the card asks, in the user's words. */
const ask = computed(() => {
	const site = text('site') || text('origin').replace(/^https?:\/\//, '')
	switch (props.step.method) {
		case 'vault.save_login':
			return {
				title: site ? `Save your login for ${site}` : 'Save a login',
				body: 'Hermes keeps it in its vault and fills it into the page. The agent never sees the password.',
				label: 'Password',
				autocomplete: 'current-password',
				action: 'Save and fill',
				sent: 'Login saved to the vault',
			}
		case 'vault.code':
			return {
				title: site ? `Enter the code ${site} sent you` : 'Enter your sign-in code',
				body: text('hint') || 'Hermes fills it into the page. The agent never sees it.',
				label: 'Code',
				autocomplete: 'one-time-code',
				action: 'Fill in code',
				sent: 'Code sent',
			}
		case 'vault.unlock_prompt': {
			const name = text('display_name') || text('backend') || 'your password manager'
			return {
				title: `Unlock ${name}`,
				body: `Hermes needs your master password to use your logins from ${name} in this chat. It is not stored.`,
				label: 'Master password',
				autocomplete: 'current-password',
				action: 'Unlock',
				sent: 'Master password sent',
			}
		}
		case 'secret':
			return {
				title: text('prompt') || `Enter ${text('env_var') || 'a secret'}`,
				body: 'Hermes saves it in its settings. The agent never sees it.',
				label: text('env_var') || 'Value',
				autocomplete: 'off',
				action: 'Save',
				sent: 'Saved',
			}
		default:
			return {
				title: 'Hermes needs your sudo password',
				body: 'It runs this command with it. The agent never sees it.',
				label: 'Sudo password',
				autocomplete: 'current-password',
				action: 'Send password',
				sent: 'Password sent',
			}
	}
})

const isLogin = computed(() => props.step.method === 'vault.save_login')
const isCode = computed(() => props.step.method === 'vault.code')
const ready = computed(() => !!secret.value && (!isLogin.value || !!identifier.value.trim()))

const ended = computed(() => {
	switch (props.step.outcome) {
		case 'sent':
			return ask.value.sent
		case 'skipped':
			return 'Skipped'
		case 'expired':
			return 'Hermes stopped waiting'
		case 'closed':
			return 'No longer waiting'
	}
	return ''
})

async function answer(value: string | null) {
	if (!props.send || sending.value) return
	sending.value = true
	try {
		await props.send(value)
	} finally {
		sending.value = false
		// Nothing typed stays on the page once it is sent.
		if (props.step.outcome) {
			identifier.value = ''
			secret.value = ''
		}
	}
}

function submit() {
	if (!ready.value) return
	const value = isLogin.value
		? JSON.stringify({ identifier: identifier.value.trim(), password: secret.value })
		: isCode.value
			? secret.value.trim()
			: secret.value
	void answer(value)
}
</script>

<template>
	<div class="ml-6 max-w-[72ch] rounded-lg border border-gold/50 bg-gold-soft/40 p-3">
		<p class="flex items-start gap-2 text-sm font-medium [overflow-wrap:anywhere]">
			<KeyRound :size="16" class="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
			<span>{{ ask.title }}</span>
		</p>
		<p v-if="open" class="mt-0.5 pl-6 text-sm text-ink-2">{{ ask.body }}</p>
		<pre
			v-if="step.method === 'sudo' && text('command')"
			class="mt-2 ml-6 overflow-x-auto rounded-md bg-surface px-3 py-2 font-mono text-xs whitespace-pre-wrap"
			>{{ text('command') }}</pre>

		<form v-if="open" class="mt-3 space-y-3 pl-6" autocomplete="on" @submit.prevent="submit">
			<label v-if="isLogin" class="block">
				<span class="label">Email or username</span>
				<input
					v-model="identifier"
					class="field w-full"
					name="username"
					autocomplete="username"
					autocapitalize="off"
					spellcheck="false"
					:disabled="sending"
				/>
			</label>
			<label class="block">
				<span class="label">{{ ask.label }}</span>
				<span class="relative block">
					<input
						v-model="secret"
						class="field w-full pr-10"
						:class="{ 'font-mono tracking-widest': isCode }"
						:type="isCode || shown ? 'text' : 'password'"
						:name="isCode ? 'one-time-code' : 'password'"
						:autocomplete="ask.autocomplete"
						:inputmode="isCode ? 'numeric' : undefined"
						autocapitalize="off"
						spellcheck="false"
						:disabled="sending"
					/>
					<button
						v-if="!isCode"
						type="button"
						class="icon-btn absolute top-1/2 right-1 -translate-y-1/2"
						:aria-label="shown ? `Hide ${ask.label.toLowerCase()}` : `Show ${ask.label.toLowerCase()}`"
						:aria-pressed="shown"
						@click="shown = !shown"
					>
						<EyeOff v-if="shown" :size="16" />
						<Eye v-else :size="16" />
					</button>
				</span>
			</label>
			<div class="flex flex-wrap gap-2">
				<button class="btn-primary" type="submit" :disabled="!ready || sending">{{ ask.action }}</button>
				<button class="btn-ghost" type="button" :disabled="sending" @click="answer(null)">Skip</button>
			</div>
		</form>
		<p v-else-if="ended" class="mt-1 pl-6 text-sm text-ink-2">{{ ended }}</p>
	</div>
</template>
