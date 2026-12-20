import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, Trash2, Users, X } from 'lucide-react';
import { FamilyTreeData, Gender, TitlePrefix } from '../types/family';
import { composeTreeTitle } from '../utils/lineage';
import { generateId, sanitizeText } from '../utils/storage';

interface StarterChildDraft {
  id: string;
  name: string;
  gender: Gender;
  spouseName: string;
  kidName: string;
}

interface StarterTreeWizardModalProps {
  onCreateTree: (tree: FamilyTreeData) => void;
  onCancel: () => void;
}

/**
 * Calm, desktop-focused 3-step Starter Tree Wizard:
 * Helps newcomers start cleanly with 2–3 starter generations instead of deleting 24 demo people.
 * After creating, users can add as many generations and relatives as they wish!
 */
export function StarterTreeWizardModal({
  onCreateTree,
  onCancel,
}: StarterTreeWizardModalProps) {
  const [step, setStep] = useState(0);
  const [familySurname, setFamilySurname] = useState('');
  const [elder1Name, setElder1Name] = useState('');
  const [elder1Late, setElder1Late] = useState(false);
  const [elder2Name, setElder2Name] = useState('');
  const [elder2Late, setElder2Late] = useState(false);

  const [children, setChildren] = useState<StarterChildDraft[]>([
    { id: 'c1', name: '', gender: 'male', spouseName: '', kidName: '' },
    { id: 'c2', name: '', gender: 'female', spouseName: '', kidName: '' },
  ]);

  const updateChild = (id: string, patch: Partial<StarterChildDraft>) => {
    setChildren((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleFinish = () => {
    const people: FamilyTreeData['people'] = {};
    const unions: FamilyTreeData['unions'] = {};

    const cleanE1 = sanitizeText(elder1Name, 80) || 'Grandfather';
    const cleanE2 = sanitizeText(elder2Name, 80);

    const e1Id = generateId('p');
    people[e1Id] = {
      id: e1Id,
      title: 'Mr.',
      name: cleanE1,
      nameHi: '',
      nickname: '',
      gender: 'male',
      isLate: elder1Late,
      maritalStatus: cleanE2 ? 'married' : 'unmarried',
      album: [],
      parentUnionId: null,
      birthOrder: 0,
    };

    const topPartners = [e1Id];
    if (cleanE2) {
      const e2Id = generateId('p');
      people[e2Id] = {
        id: e2Id,
        title: 'Mrs.',
        name: cleanE2,
        nameHi: '',
        nickname: '',
        gender: 'female',
        isLate: elder2Late,
        maritalStatus: 'married',
        album: [],
        parentUnionId: null,
        birthOrder: 0,
      };
      topPartners.push(e2Id);
    }

    const rootUnionId = generateId('u');
    unions[rootUnionId] = {
      id: rootUnionId,
      partnerIds: topPartners,
      order: 1,
      status: elder1Late || elder2Late ? 'widowed' : 'active',
      childrenIds: [],
    };

    const filledKids = children.filter((c) => c.name.trim().length > 0);
    filledKids.forEach((child, idx) => {
      const cid = generateId('p');
      const title: TitlePrefix = child.gender === 'female' ? (child.spouseName.trim() ? 'Mrs.' : 'Ms.') : 'Mr.';
      const cleanSpouse = sanitizeText(child.spouseName, 80);
      const cleanGrandkid = sanitizeText(child.kidName, 80);

      people[cid] = {
        id: cid,
        title,
        name: sanitizeText(child.name, 80),
        nameHi: '',
        nickname: '',
        gender: child.gender,
        isLate: false,
        maritalStatus: cleanSpouse ? 'married' : 'unmarried',
        album: [],
        parentUnionId: rootUnionId,
        birthOrder: idx,
      };
      unions[rootUnionId].childrenIds.push(cid);

      if (cleanSpouse || cleanGrandkid) {
        const subPartners = [cid];
        if (cleanSpouse) {
          const spId = generateId('p');
          const spGender: Gender = child.gender === 'male' ? 'female' : 'male';
          people[spId] = {
            id: spId,
            title: spGender === 'female' ? 'Mrs.' : 'Mr.',
            name: cleanSpouse,
            nameHi: '',
            nickname: '',
            gender: spGender,
            isLate: false,
            maritalStatus: 'married',
            album: [],
            parentUnionId: null,
            birthOrder: 0,
          };
          subPartners.push(spId);
        }

        const subUnionId = generateId('u');
        unions[subUnionId] = {
          id: subUnionId,
          partnerIds: subPartners,
          order: 1,
          status: 'active',
          childrenIds: [],
        };

        if (cleanGrandkid) {
          const gkId = generateId('p');
          people[gkId] = {
            id: gkId,
            title: 'Master',
            name: cleanGrandkid,
            nameHi: '',
            nickname: '',
            gender: 'male',
            isLate: false,
            maritalStatus: 'unmarried',
            album: [],
            parentUnionId: subUnionId,
            birthOrder: 0,
          };
          unions[subUnionId].childrenIds.push(gkId);
        }
      }
    });

    const title = composeTreeTitle(sanitizeText(familySurname, 40));
    onCreateTree({
      treeTitle: title || 'Family Tree',
      version: 1,
      updatedAt: new Date().toISOString(),
      people,
      unions,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Build Your Starter Tree"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#E5E5E0] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-3.5 border-b border-[#EFECE6] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
              Step {step + 1} of 3 · Quick Starter
            </p>
            <h2 className="font-display text-xl font-semibold text-[#1C1917] flex items-center gap-2 mt-0.5">
              <Users className="w-4.5 h-4.5 text-[#14532D]" />
              {step === 0
                ? 'Start with your top elders'
                : step === 1
                  ? 'Add 1 or 2 children'
                  : 'Optional 3rd generation'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {step === 0 && (
            <>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Start simple with just 2–3 generations right now. Once created, you can add <strong>unlimited generations and branches</strong> anytime.
              </p>

              <div>
                <label className="block text-[11px] font-semibold text-[#57544F] mb-1">
                  Family surname <span className="font-normal text-[#8C8276]">(optional)</span>
                </label>
                <input
                  type="text"
                  value={familySurname}
                  onChange={(e) => setFamilySurname(e.target.value)}
                  placeholder="e.g., Kukreti"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                />
              </div>

              <div className="p-4 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] space-y-2.5">
                <label className="block text-xs font-semibold text-[#1C1917]">Top Elder (Grandfather)</label>
                <input
                  type="text"
                  value={elder1Name}
                  onChange={(e) => setElder1Name(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                  autoFocus
                />
                <label className="inline-flex items-center gap-2 text-xs text-[#57544F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={elder1Late}
                    onChange={(e) => setElder1Late(e.target.checked)}
                    className="w-4 h-4 accent-[#B95A5A]"
                  />
                  Late (passed away)
                </label>
              </div>

              <div className="p-4 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] space-y-2.5">
                <label className="block text-xs font-semibold text-[#1C1917]">
                  Spouse (Grandmother) <span className="font-normal text-[#8C8276]">(optional)</span>
                </label>
                <input
                  type="text"
                  value={elder2Name}
                  onChange={(e) => setElder2Name(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                />
                <label className="inline-flex items-center gap-2 text-xs text-[#57544F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={elder2Late}
                    onChange={(e) => setElder2Late(e.target.checked)}
                    className="w-4 h-4 accent-[#B95A5A]"
                  />
                  Late (passed away)
                </label>
              </div>
            </>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <p className="text-xs text-[#66635E] leading-relaxed">
                Add their children below. Leave blank any slot you don&apos;t need—you can add more anytime with <strong>+</strong>.
              </p>

              {children.map((child, idx) => (
                <div
                  key={child.id}
                  className="p-3.5 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] flex flex-wrap items-center gap-2"
                >
                  <span className="text-[11px] font-semibold text-[#78746E] w-full">
                    Child {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={child.name}
                    onChange={(e) => updateChild(child.id, { name: e.target.value })}
                    placeholder="Full name"
                    className="flex-1 min-w-[160px] h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                  />
                  <select
                    value={child.gender}
                    onChange={(e) => updateChild(child.id, { gender: e.target.value as Gender })}
                    className="h-10 px-2.5 rounded-xl border border-[#D4D4CE] bg-white text-xs font-medium"
                  >
                    <option value="male">Son</option>
                    <option value="female">Daughter</option>
                  </select>
                  {children.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setChildren((prev) => prev.filter((c) => c.id !== child.id))}
                      aria-label="Remove child"
                      className="w-9 h-9 rounded-xl hover:bg-[#FEF2F2] text-[#78746E] hover:text-[#991B1B] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}

              {children.length < 4 && (
                <button
                  type="button"
                  onClick={() =>
                    setChildren((prev) => [
                      ...prev,
                      { id: `c_${Date.now()}`, name: '', gender: 'male', spouseName: '', kidName: '' },
                    ])
                  }
                  className="w-full h-10 rounded-xl border border-dashed border-[#C7C5BE] hover:border-[#14532D] text-xs font-semibold text-[#14532D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add another child
                </button>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-[#66635E] leading-relaxed">
                Want to add a spouse or one grandchild right away? Totally optional—hit <strong>Create My Tree</strong> whenever ready.
              </p>

              {children.filter((c) => c.name.trim()).length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] text-xs text-[#66635E] text-center">
                  No problem—we&apos;ll start your clean tree with just your top elders so you can build out every branch at your own pace.
                </div>
              ) : (
                children
                  .filter((c) => c.name.trim())
                  .map((child) => (
                    <div
                      key={child.id}
                      className="p-3.5 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] space-y-2"
                    >
                      <p className="text-xs font-semibold text-[#1C1917]">{child.name}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={child.spouseName}
                          onChange={(e) => updateChild(child.id, { spouseName: e.target.value })}
                          placeholder="Spouse name (optional)"
                          className="h-9 px-3 rounded-xl border border-[#D4D4CE] bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={child.kidName}
                          onChange={(e) => updateChild(child.id, { kidName: e.target.value })}
                          placeholder="First child name (optional)"
                          className="h-9 px-3 rounded-xl border border-[#D4D4CE] bg-white text-xs"
                        />
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#FAF9F7] border-t border-[#EFECE6] flex items-center justify-between gap-2">
          {step === 0 ? (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[42px] px-4 rounded-xl border border-[#E5E5E0] bg-white text-xs font-medium text-[#44403C] cursor-pointer"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="min-h-[42px] px-4 rounded-xl border border-[#D4D4CE] bg-white text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          )}

          {step < 2 ? (
            <button
              type="button"
              disabled={step === 0 && !elder1Name.trim()}
              onClick={() => setStep((s) => s + 1)}
              className="min-h-[42px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[42px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Create My Tree
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
