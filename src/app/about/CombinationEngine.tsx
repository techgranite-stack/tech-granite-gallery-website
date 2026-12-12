'use client';

import { useState, useRef, useEffect } from 'react';
import styles from './about.module.css';

const STONE_ITEMS = [
  { label: 'Granite', href: '/granite' },
  { label: 'Quartz', href: '/collections/quartz' },
  { label: 'Indian Marble', href: '/marble' },
  { label: 'Imported Marble', href: '/marble' },
  { label: 'Sandstone', href: '/collections/sandstone' },
  { label: 'Exotic Quartzite', href: '/collections/quartzite' },
  { label: 'Onyx', href: '/collections/onyx' },
  { label: 'Limestone', href: '/collections/limestone' },
  { label: 'Slate', href: '/collections/slate' },
];

const APPLICATION_ITEMS = [
  { label: 'Living Room Flooring', href: '/applications/flooring' },
  { label: 'Kitchen Countertops', href: '/applications/kitchen-countertops' },
  { label: 'Wall Cladding', href: '/applications/wall-cladding' },
  { label: 'Bathroom Vanities', href: '/applications/bathroom' },
  { label: 'Staircases', href: '/applications/staircase' },
  { label: 'Outdoor Paving', href: '/applications/exterior-cladding' },
  { label: 'Feature Walls', href: '/applications/wall-cladding' },
  { label: 'Commercial Lobbies', href: '/applications/flooring' },
];

const FINISH_ITEMS = [
  { label: 'Mirror Polished', href: '/finishes/polished' },
  { label: 'Honed / Satin', href: '/finishes/honed' },
  { label: 'Leathered', href: '/finishes/leathered' },
  { label: 'Flamed', href: '/finishes/flamed' },
  { label: 'Bush Hammered', href: '/finishes/bush-hammered' },
  { label: 'Shot Blast', href: '/finishes/shot-blast' },
  { label: 'Hydro Blast', href: '/finishes/hydro-blast' },
  { label: 'Chiseled', href: '/finishes/chiseled' },
];

interface CustomSelectProps {
  label: string;
  options: { label: string; href?: string }[];
  value: string;
  onChange: (val: string) => void;
}

function CustomSelect({ label, options, value, onChange }: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find((o) => o.label === value) || options[0];

  return (
    <div className={styles.comboGroup} ref={dropdownRef}>
      <label className={styles.comboLabel}>{label}</label>
      <div className={styles.customSelectWrap}>
        <button
          type="button"
          className={`${styles.customSelectTrigger} ${isOpen ? styles.open : ''}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span>{selectedOption?.label}</span>
          <span className={styles.customSelectChevron}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </button>

        {isOpen && (
          <div className={styles.customDropdownMenu} onWheel={(e) => e.stopPropagation()}>
            {options.map((opt) => {
              const isSelected = opt.label === value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  className={`${styles.customOption} ${isSelected ? styles.selectedOption : ''}`}
                  onClick={() => {
                    onChange(opt.label);
                    setIsOpen(false);
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected && <span className={styles.optionCheck}>✓</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CombinationEngine() {
  const [selectedStone, setSelectedStone] = useState('Imported Marble');
  const [selectedApp, setSelectedApp] = useState('Kitchen Countertops');
  const [selectedFinish, setSelectedFinish] = useState('Mirror Polished');

  const waMessage = encodeURIComponent(
    `Hello Granite Gallery team, I am interested in exploring: ${selectedStone} for ${selectedApp} with a ${selectedFinish} finish. Please provide samples and factory pricing.`
  );
  const waUrl = `https://wa.me/919116622422?text=${waMessage}`;

  return (
    <div className={styles.comboEngine}>
      <div className={styles.comboEngineBg} />
      <div className={styles.comboHeader}>
        <span className={styles.comboTag}>Interactive Combination Engine</span>
        <h3 className={styles.comboTitle}>Create Your Custom Stone Combination</h3>
      </div>

      <div className={styles.comboControls}>
        <CustomSelect
          label="Select Natural Stone"
          options={STONE_ITEMS}
          value={selectedStone}
          onChange={setSelectedStone}
        />
        <CustomSelect
          label="Select Application"
          options={APPLICATION_ITEMS}
          value={selectedApp}
          onChange={setSelectedApp}
        />
        <CustomSelect
          label="Select Surface Finish"
          options={FINISH_ITEMS}
          value={selectedFinish}
          onChange={setSelectedFinish}
        />
      </div>

      {/* Combination Result Card */}
      <div className={styles.comboResultCard}>
        <div className={styles.comboResultText}>
          <div className={styles.comboResultFormula}>
            {selectedStone} + {selectedApp} + {selectedFinish} Finish
          </div>
          <div className={styles.comboResultDesc}>
            Custom processed at our Kishangarh factory with sequential book-matching &amp; international export packing.
          </div>
        </div>

        <a
          data-wa-source="about_page"
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.comboBtn}
        >
          <span>Request Custom Quote</span>
          <span>→</span>
        </a>
      </div>
    </div>
  );
}
