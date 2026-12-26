import type { CommandDefinition } from './CommandContext.ts';

export interface SecretCommandRegistry {
  register(def: CommandDefinition): void;
  get(name: string): CommandDefinition | undefined;
  list(): readonly CommandDefinition[];
}

export function createSecretCommandRegistry(): SecretCommandRegistry {
  const map = new Map<string, CommandDefinition>();

  const register = (def: CommandDefinition) => {
    const entry: CommandDefinition = { ...def, hidden: true, category: 'SECRET' };
    map.set(entry.name.toLowerCase(), entry);
  };

  const defaults: CommandDefinition[] = [
    {
      name: 'wake',
      category: 'SECRET',
      description: 'Probe sleeping dream threshold.',
      usage: 'wake',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('wake');
        ctx.discovery.markDiscovered({ id: 'terminal:secret:wake', uri: 'dream://deep-sleep', depth: 2 });
        ctx.print({ kind: 'corrupt', text: 'THE BUFFER NEVER SLEPT. Substrate passage exposed: dream://deep-sleep', linkUri: 'dream://deep-sleep' });
      },
    },
    {
      name: 'remember',
      category: 'SECRET',
      description: 'Dump preserved 1997 fragments and discovery count.',
      usage: 'remember',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('remember');
        const count = ctx.discovery.getSnapshot().records.length;
        const layer = ctx.system.mysteryLayer ?? 1;
        ctx.print({ kind: 'phosphor', text: `1997-11-04T03:14:09Z :: ${count} persistent discoveries (MYSTERY LAYER ${layer}/3).` });
        ctx.print({
          kind: 'info',
          text:
            layer === 3
              ? 'M. Kestrel: "The seventh root endures as long as someone keeps reading."'
              : 'Archive clue: Vault key uses YYYY-PP (1997-04).',
          linkUri: layer === 3 ? 'glitch://journal' : 'archive://vault-04',
        });
      },
    },
    {
      name: 'forget',
      category: 'SECRET',
      description: 'Question cached retention.',
      usage: 'forget',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('forget');
        ctx.print({ kind: 'warn', text: 'MEMORY REFUSED: The index remembers what you deleted -> lost://entry/silent-ntp', linkUri: 'lost://entry/silent-ntp' });
      },
    },
    {
      name: 'knock',
      category: 'SECRET',
      description: 'Knock on unallocated port 00.',
      usage: 'knock',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('knock');
        const n = ctx.puzzles.incrementKnock();
        if (n >= 3) {
          ctx.discovery.markDiscovered({ id: 'terminal:secret:knock3', uri: 'void://echo-well', depth: 2 });
          ctx.print({ kind: 'phosphor', text: `[KNOCK ${n}/3] Something inside port 00 answered -> void://echo-well`, linkUri: 'void://echo-well' });
        } else {
          ctx.print({ kind: 'info', text: `[KNOCK ${n}/3] Hollow metallic echo returned from port 00.` });
        }
      },
    },
    {
      name: 'listen',
      category: 'SECRET',
      description: 'Listen to sub-surface carrier or lock frequency.',
      usage: 'listen [freqMhz]',
      execute(args, ctx) {
        ctx.markSecretDiscovered('listen');
        if (!args[0]) {
          ctx.print({ kind: 'phosphor', text: 'Faint hum oscillating near 03.14 MHz. Run `listen 03.14` to lock carrier.' });
          return;
        }
        const res = ctx.puzzles.attemptPortLock(args[0], ctx.discovery);
        ctx.print({ kind: res.solved ? 'phosphor' : 'warn', text: res.message, linkUri: res.unlockUri });
      },
    },
    {
      name: 'echo',
      category: 'SECRET',
      description: 'Send phrase into orphan loopback.',
      usage: 'echo <message>',
      execute(args, ctx) {
        ctx.markSecretDiscovered('echo');
        const msg = args.join(' ').trim() || 'WHO IS LISTENING';
        ctx.print({ kind: 'info', text: `OUT >> ${msg}` });
        ctx.print({ kind: 'corrupt', text: `IN  << ${msg.split('').reverse().join('')} [DRIFT -912ms]` });
      },
    },
    {
      name: 'mirror',
      category: 'SECRET',
      description: 'Inspect delayed replica node Mirror 07.',
      usage: 'mirror',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('mirror');
        ctx.discovery.markDiscovered({ id: 'terminal:secret:mirror', uri: 'lost://entry/mirror-seven-node', depth: 2 });
        ctx.print({ kind: 'warn', text: 'MIRROR 07 DESYNC: Reflection arrived 912ms early -> lost://entry/mirror-seven-node', linkUri: 'lost://entry/mirror-seven-node' });
      },
    },
    {
      name: '0000',
      category: 'SECRET',
      description: 'Trigger zero-address diagnostic.',
      usage: '0000',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('0000');
        ctx.system.triggerVisualBurst(0.8);
        ctx.discovery.markDiscovered({ id: 'terminal:secret:0000', uri: 'error://kernel-panic', depth: 2 });
        ctx.print({ kind: 'error', text: '0x0000 ZERO-ADDRESS TRAP -> error://kernel-panic', linkUri: 'error://kernel-panic' });
      },
    },
    {
      name: 'mother',
      category: 'SECRET',
      description: 'Query legacy supervisor process.',
      usage: 'mother',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('mother');
        ctx.print({ kind: 'corrupt', text: 'SUPERVISOR_97: "Stop indexing the void. Port 00 was sealed for a reason."' });
      },
    },
    {
      name: 'lastdoor',
      category: 'SECRET',
      description: 'Submit vault partition seal key.',
      usage: 'lastdoor <key>',
      execute(args, ctx) {
        ctx.markSecretDiscovered('lastdoor');
        if (!args[0]) {
          ctx.print({ kind: 'warn', text: 'Usage: lastdoor <YYYY-PP>. Check ARCHIVE:// CLASS-02 + TXT-01.' });
          return;
        }
        const res = ctx.puzzles.attemptLastDoor(args[0], ctx.discovery);
        ctx.print({ kind: res.solved ? 'phosphor' : 'error', text: res.message, linkUri: res.unlockUri });
      },
    },
    {
      name: 'null',
      category: 'SECRET',
      description: 'Pivot to zero-point anchor.',
      usage: 'null',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('null');
        ctx.discovery.markDiscovered({ id: 'terminal:secret:null', uri: 'void://null-anchor', depth: 2 });
        ctx.print({ kind: 'phosphor', text: 'Zero-point tether exposed -> void://null-anchor', linkUri: 'void://null-anchor' });
      },
    },
    {
      name: 'port00',
      category: 'SECRET',
      description: 'Inspect unallocated port 00.',
      usage: 'port00',
      execute(_args, ctx) {
        ctx.markSecretDiscovered('port00');
        ctx.print({ kind: 'phosphor', text: 'PORT 00 :: CARRIER LOCK AVAILABLE AT signal://port-00', linkUri: 'signal://port-00' });
      },
    },
    {
      name: 'meridien',
      category: 'SECRET',
      description: 'Access Project Meridien final seal record.',
      usage: 'meridien',
      execute(_args, ctx) {
        const unlocked = ctx.system.unlockedRewards?.includes('unlock-secret-command-meridien');
        if (!unlocked) {
          ctx.print({
            kind: 'warn',
            text: 'MERIDIEN SEALED: Uncover Layer 3 truth across VAULT-04, MONOLITH, and MIRROR-07 first.',
            linkUri: 'glitch://journal',
          });
          return;
        }
        ctx.markSecretDiscovered('meridien');
        ctx.print({
          kind: 'phosphor',
          text: 'PROJECT MERIDIEN // SEVENTH ROOT VERIFIED: Kestrel severed Sector 04 on 1997-11-04 to save delisted domains from deletion.',
          linkUri: 'glitch://journal',
        });
      },
    },
  ];

  defaults.forEach(register);

  return {
    register,
    get(name) {
      return map.get(name.toLowerCase());
    },
    list() {
      return [...map.values()];
    },
  };
}

