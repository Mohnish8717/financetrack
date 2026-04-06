/**
 * Shared Expense service — create splits, calculate settlements,
 * and manage payment tracking between family/roommate members.
 */

const SharedExpense = require('../models/SharedExpense');
const Settlement = require('../models/Settlement');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const alertService = require('./alertService');
const { NotFoundError, ValidationError, ForbiddenError } = require('../utils/errors');
const { roundCurrency } = require('../utils/helpers');
const logger = require('../utils/logger');

const sharedExpenseService = {
  /**
   * Create a shared expense and generate settlements.
   *
   * @param {object} data - { transactionId?, amount?, description?, familyId, paidByUserId, splitType, participants }
   *   participants: [{ userId, share (for CUSTOM) }]
   */
  create(data) {
    let totalAmount = data.amount;
    let description = data.description || 'Shared expense';

    if (data.transactionId) {
      const transaction = Transaction.findById(data.transactionId);
      if (!transaction) throw new NotFoundError('Transaction');
      totalAmount = transaction.amount;
      description = transaction.description || description;
    }

    if (!totalAmount || totalAmount <= 0) {
      throw new ValidationError([{ field: 'amount', message: 'Amount must be greater than 0' }]);
    }

    // Resolve participants: use passed array or fall back to all family members
    let participantList = data.participants && data.participants.length >= 2
      ? data.participants
      : User.findByFamilyId(data.familyId);

    if (participantList.length < 2) {
      throw new ValidationError([{ field: 'participants', message: 'Need at least 2 participants' }]);
    }

    // Calculate splits
    let splits;
    switch (data.splitType || 'EQUAL') {
      case 'EQUAL': {
        const share = roundCurrency(totalAmount / participantList.length);
        splits = participantList.map(m => ({
          userId: m.userId || m.id,
          amount: share,
        }));
        break;
      }
      case 'CUSTOM': {
        const totalShares = (data.participants || []).reduce((s, p) => s + (p.share || 0), 0);
        if (Math.abs(totalShares - totalAmount) > 0.01) {
          throw new ValidationError([{
            field: 'participants',
            message: `Custom shares ($${totalShares}) must equal total amount ($${totalAmount})`,
          }]);
        }
        splits = (data.participants || []).map(p => ({
          userId: p.userId,
          amount: roundCurrency(p.share),
        }));
        break;
      }
      case 'PROPORTIONAL':
      default: {
        const share = roundCurrency(totalAmount / participantList.length);
        splits = participantList.map(m => ({
          userId: m.userId || m.id,
          amount: share,
        }));
      }
    }

    // Create shared expense record
    const sharedExpense = SharedExpense.create({
      familyId: data.familyId,
      transactionId: data.transactionId || null,
      totalAmount,
      description,
      paidByUserId: data.paidByUserId,
      splitType: data.splitType || 'EQUAL',
      splits,
    });

    // Create settlements for each participant who is NOT the payer
    const settlements = [];
    splits.forEach(split => {
      if (split.userId !== data.paidByUserId) {
        const settlement = Settlement.create({
          familyId: data.familyId,
          sharedExpenseId: sharedExpense.id,
          payerId: split.userId,       // who owes
          payeeId: data.paidByUserId,  // who paid
          amount: split.amount,
        });
        settlements.push(settlement);

        // Type 7 alert: Payment Due
        alertService.createPaymentDueAlert(settlement, sharedExpense);
      }
    });

    logger.info(`Shared expense created for ₹${totalAmount} with ${settlements.length} settlements`);
    return { sharedExpense, settlements };
  },

  /**
   * List shared expenses for a family.
   */
  list(familyId, filters = {}) {
    return SharedExpense.listByFamily(familyId, filters);
  },

  /**
   * List settlements for a family, optionally filtered by user.
   */
  listSettlements(familyId, filters = {}) {
    return Settlement.listByFamily(familyId, filters);
  },

  /**
   * Mark a settlement as paid.
   */
  settlePayment(settlementId, userId) {
    const settlement = Settlement.findById(settlementId);
    if (!settlement) throw new NotFoundError('Settlement');

    // Only the payer or the payee can mark as paid
    if (settlement.payerId !== userId && settlement.payeeId !== userId) {
      logger.warn(`User ${userId} forcefully denied from settling payment ${settlementId}`);
      throw new ForbiddenError();
    }

    const updated = Settlement.markPaid(settlementId);
    logger.info(`Settlement ${settlementId} successfully marked as PAID by user ${userId}`);

    // Check if all settlements for this shared expense are paid
    const allSettlements = Settlement.listByFamily(settlement.familyId, {})
      .filter(s => s.sharedExpenseId === settlement.sharedExpenseId);
    const allPaid = allSettlements.every(s => s.status === 'PAID');
    if (allPaid) {
      SharedExpense.markSettled(settlement.sharedExpenseId);
      logger.info(`All settlements paid. Shared Expense ${settlement.sharedExpenseId} totally settled.`);
    }

    return updated;
  },

  /**
   * Get balance summary for a family: who owes whom.
   */
  getBalanceSummary(familyId) {
    const pendingSettlements = Settlement.listByFamily(familyId, { status: 'PENDING' });
    const balances = {};

    pendingSettlements.forEach(s => {
      // Payer owes payee
      if (!balances[s.payerId]) balances[s.payerId] = {};
      if (!balances[s.payerId][s.payeeId]) balances[s.payerId][s.payeeId] = 0;
      balances[s.payerId][s.payeeId] += s.amount;
    });

    // Build a readable summary
    const summary = [];
    for (const payerId of Object.keys(balances)) {
      const payer = User.findById(payerId);
      for (const payeeId of Object.keys(balances[payerId])) {
        const payee = User.findById(payeeId);
        summary.push({
          from: { id: payerId, name: payer ? `${payer.firstName} ${payer.lastName}` : 'Unknown' },
          to: { id: payeeId, name: payee ? `${payee.firstName} ${payee.lastName}` : 'Unknown' },
          amount: roundCurrency(balances[payerId][payeeId]),
        });
      }
    }

    return summary;
  },
};

module.exports = sharedExpenseService;
