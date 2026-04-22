/**
 * Chat Toolbar
 * Session selector, new session, and refresh.
 * Rendered in the Header when on the Chat page.
 */
import { useMemo } from 'react';
import { RefreshCw, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useChatStore } from '@/stores/chat';
import { useAgentsStore } from '@/stores/agents';
import { useProviderStore } from '@/stores/providers';
import type { ProviderAccount, ProviderVendorInfo, ProviderWithKeyInfo } from '@/stores/providers';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

function providerKeyFromAccount(account: ProviderAccount): string {
  if (account.vendorId === 'custom' || account.vendorId === 'ollama') {
    const suffix = account.id.replace(/-/g, '').slice(0, 8);
    return `${account.vendorId}-${suffix}`;
  }
  if (account.vendorId === 'minimax-portal-cn') {
    return 'minimax-portal';
  }
  return account.vendorId;
}

function hasConfiguredProviderCredentials(
  account: ProviderAccount,
  statusById: Map<string, ProviderWithKeyInfo>,
): boolean {
  if (account.authMode === 'oauth_device' || account.authMode === 'oauth_browser' || account.authMode === 'local') {
    return true;
  }
  return statusById.get(account.id)?.hasKey ?? false;
}

function resolveAccountDefaultModelId(account: ProviderAccount, vendor: ProviderVendorInfo | undefined): string | undefined {
  const fromAccount = (account.model || '').trim();
  if (fromAccount) return fromAccount;
  const fromVendor = (vendor?.defaultModelId || '').trim();
  return fromVendor || undefined;
}

function splitModelRef(modelRef: string | null | undefined): { providerKey: string; modelId: string } | null {
  const value = (modelRef || '').trim();
  if (!value) return null;
  const separatorIndex = value.indexOf('/');
  if (separatorIndex <= 0 || separatorIndex >= value.length - 1) return null;
  return {
    providerKey: value.slice(0, separatorIndex),
    modelId: value.slice(separatorIndex + 1),
  };
}

export function ChatToolbar() {
  const refresh = useChatStore((s) => s.refresh);
  const loading = useChatStore((s) => s.loading);
  const currentAgentId = useChatStore((s) => s.currentAgentId);
  const agents = useAgentsStore((s) => s.agents);
  const defaultModelRef = useAgentsStore((s) => s.defaultModelRef);
  const updateDefaultModel = useAgentsStore((s) => s.updateDefaultModel);
  const updateAgentModel = useAgentsStore((s) => s.updateAgentModel);
  const providerAccounts = useProviderStore((s) => s.accounts);
  const providerStatuses = useProviderStore((s) => s.statuses);
  const providerVendors = useProviderStore((s) => s.vendors);
  const { t } = useTranslation('chat');
  const currentAgentName = useMemo(
    () => (agents ?? []).find((agent) => agent.id === currentAgentId)?.name ?? currentAgentId,
    [agents, currentAgentId],
  );
  const currentAgent = useMemo(
    () => (agents ?? []).find((agent) => agent.id === currentAgentId) ?? null,
    [agents, currentAgentId],
  );

  const providerVendorById = useMemo(() => {
    const map = new Map<string, ProviderVendorInfo>();
    for (const v of (Array.isArray(providerVendors) ? providerVendors : [])) map.set(v.id, v);
    return map;
  }, [providerVendors]);

  const providerStatusById = useMemo(() => {
    const map = new Map<string, ProviderWithKeyInfo>();
    for (const s of (Array.isArray(providerStatuses) ? providerStatuses : [])) map.set(s.id, s);
    return map;
  }, [providerStatuses]);

  const runtimeModelOptions = useMemo(() => {
    return (providerAccounts ?? [])
      .filter((a) => a.enabled)
      .filter((a) => hasConfiguredProviderCredentials(a, providerStatusById))
      .map((account) => {
        const vendor = providerVendorById.get(account.vendorId);
        const providerKey = providerKeyFromAccount(account);
        const modelId = resolveAccountDefaultModelId(account, vendor);
        const modelRef = modelId ? `${providerKey}/${modelId}` : null;
        const label = `${account.label || providerKey}${modelId ? ` · ${modelId}` : ''}`;
        return {
          id: account.id,
          providerKey,
          modelId,
          modelRef,
          label,
        };
      })
      .filter((o) => Boolean(o.modelRef));
  }, [providerAccounts, providerStatusById, providerVendorById]);

  const defaultModelSelectValue = useMemo(() => {
    const parsed = splitModelRef(defaultModelRef);
    if (!parsed) return '';
    return defaultModelRef || '';
  }, [defaultModelRef]);

  const agentOverrideValue = useMemo(() => {
    const override = currentAgent?.overrideModelRef;
    return override || '';
  }, [currentAgent?.overrideModelRef]);

  return (
    <div className="flex items-center gap-2">
      <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-black/10 bg-white/70 px-3 py-1.5 text-[12px] font-medium text-foreground/80 dark:border-white/10 dark:bg-white/5">
        <Bot className="h-3.5 w-3.5 text-primary" />
        <span>{t('toolbar.currentAgent', { agent: currentAgentName })}</span>
      </div>
      <div className="hidden md:flex items-center gap-2">
        <Select
          className="h-8 w-[260px] text-[12px]"
          value={defaultModelSelectValue}
          onChange={(e) => {
            const next = e.target.value.trim();
            void updateDefaultModel(next ? next : null);
          }}
          disabled={runtimeModelOptions.length === 0}
          title="Default model"
        >
          <option value="">{t('toolbar.modelDefaultUnset', { defaultValue: 'Default model (not set)' })}</option>
          {runtimeModelOptions.map((o) => (
            <option key={o.id} value={o.modelRef || ''}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select
          className="h-8 w-[260px] text-[12px]"
          value={agentOverrideValue}
          onChange={(e) => {
            const next = e.target.value.trim();
            void updateAgentModel(currentAgentId, next ? next : null);
          }}
          disabled={!currentAgent || runtimeModelOptions.length === 0}
          title="Agent override"
        >
          <option value="">{t('toolbar.modelInherit', { defaultValue: 'Inherit default' })}</option>
          {runtimeModelOptions.map((o) => (
            <option key={o.id} value={o.modelRef || ''}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      {/* Refresh */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => refresh()}
            disabled={loading}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{t('toolbar.refresh')}</p>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
