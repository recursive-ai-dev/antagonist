import { describe, it, expect } from 'vitest';
import {
  NPCStateManager,
  DialogueGraphNavigator,
  SocraticDialogueGenerator,
  DialogueNode,
} from '../dialogueSystem';
import { createInitialState } from '../../reducers/gameReducer';

describe('Dialogue System', () => {
  it('navigates a dialogue graph across an edge', () => {
    const nodes: DialogueNode[] = [
      {
        id: 'start',
        text: 'The worker watches you.',
        edges: [{ to: 'end', priority: 1 }],
      },
      { id: 'end', text: 'The worker turns away.' },
    ];
    const navigator = new DialogueGraphNavigator(nodes);
    const npcState = new NPCStateManager().getState('worker-1'); // Try a known NPC

    expect(navigator.start('start')?.id).toBe('start');

    const result = navigator.navigate('continue', createInitialState(), npcState);
    expect(result.node?.id).toBe('end');
    expect(result.node?.text).toBe('The worker turns away.');
  });

  it('clamps NPC trust between 0 and 10', () => {
    const manager = new NPCStateManager();

    manager.updateTrust('worker-1', -50);
    expect(manager.getState('worker-1').trustLevel).toBe(0);

    manager.updateTrust('worker-1', 50);
    expect(manager.getState('worker-1').trustLevel).toBe(10);
  });

  it('serializes and deserializes NPC state preserving Set and Map', () => {
    const manager = new NPCStateManager();
    manager.recordTopic('worker-1', 'consciousness');
    manager.setMemory('worker-1', 'warned', true);
    manager.updateTrust('worker-1', 2);

    const restored = new NPCStateManager();
    restored.deserialize(manager.serialize());

    const state = restored.getState('worker-1');
    expect(state.trustLevel).toBe(5);
    expect(state.topicsDiscussed instanceof Set).toBe(true);
    expect(state.topicsDiscussed.has('consciousness')).toBe(true);
    expect(state.memory instanceof Map).toBe(true);
    expect(state.memory.get('warned')).toBe(true);
  });

  it('generates Socratic questions and evaluates response insight', () => {
    const generator = new SocraticDialogueGenerator();
    const npcState = new NPCStateManager().getState('worker-1');

    const { question, expectedDepth } = generator.generateQuestion(npcState, 20, 'consciousness');
    expect(question.length).toBeGreaterThan(0);
    expect(expectedDepth).toBeGreaterThanOrEqual(1);
    expect(expectedDepth).toBeLessThanOrEqual(5);

    const evaluation = generator.evaluateResponse(
      'I believe consciousness and awareness give our reality meaning and purpose.',
      expectedDepth
    );
    expect(evaluation.insight).toBeGreaterThan(0);
    expect(evaluation.insight).toBeLessThanOrEqual(10);
  });
});
