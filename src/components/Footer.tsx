import React from 'react';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { AnveshaLogo } from './AnveshaLogo';

interface FooterProps {
  onNavigate?: (view: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const go = (target: string) => {
    if (onNavigate) onNavigate(target);
  };

  return (
    <footer className="bg-[#0C1930] text-[#F5F4EF] border-t border-[#C7A76C]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-white/10">
          <div className="md:col-span-2 space-y-3">
            <AnveshaLogo onDark />
            <p className="text-sm text-[#A6B0C1] max-w-md leading-relaxed">
              Discover Skills. Unlock Opportunities. Shape Your Future.
              <br />
              <span className="text-[#E0CFA8]">हुनर की पहचान, अवसरों की नई उड़ान।</span>
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#A6B0C1]">
              <button
                type="button"
                onClick={() => go('support')}
                className="inline-flex items-center gap-1.5 hover:text-[#C7A76C] transition-colors cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#9A80EE]" />
                WhatsApp Support
              </button>
              <button
                type="button"
                onClick={() => go('support')}
                className="inline-flex items-center gap-1.5 hover:text-[#C7A76C] transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-[#C7A76C]" />
                Email Support
              </button>
              <button
                type="button"
                onClick={() => go('support')}
                className="inline-flex items-center gap-1.5 hover:text-[#C7A76C] transition-colors cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-[#9A80EE]" />
                Request Callback
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-[#C7A76C]">Platform</h3>
            <ul className="space-y-2 text-[#A6B0C1]">
              <li>
                <button type="button" onClick={() => go('skill-analysis')} className="hover:text-white transition-colors cursor-pointer">
                  AI Skill Intelligence
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('prompt-lab')} className="hover:text-white transition-colors cursor-pointer">
                  Prompt Engineering Lab
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('testing-module')} className="hover:text-white transition-colors cursor-pointer">
                  5-Candidate Validation
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('explore-jobs')} className="hover:text-white transition-colors cursor-pointer">
                  Explore Opportunities
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-[#C7A76C]">Trust & Support</h3>
            <ul className="space-y-2 text-[#A6B0C1]">
              <li>
                <button type="button" onClick={() => go('workflow')} className="hover:text-white transition-colors cursor-pointer">
                  Responsible AI & Workflow
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('support')} className="hover:text-white transition-colors cursor-pointer">
                  Help Centre & Contact
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('privacy')} className="hover:text-white transition-colors cursor-pointer">
                  Privacy Policy & Terms
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('career-guidance')} className="hover:text-white transition-colors cursor-pointer">
                  Career Guidance
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="text-sm leading-relaxed text-[#F5F4EF]">
            <p className="font-semibold text-[#E0CFA8]">
              Made By Akhilaa with ⚡️
            </p>
            <p className="text-xs text-[#A6B0C1]">
              © 2026 ANVESHA
              <br />
              All Rights are Reserved
            </p>
          </div>
          <p className="text-xs text-[#A6B0C1] max-w-md">
            AI analysis assists human decision-making and never replaces human judgement.
          </p>
        </div>
      </div>
    </footer>
  );
}
