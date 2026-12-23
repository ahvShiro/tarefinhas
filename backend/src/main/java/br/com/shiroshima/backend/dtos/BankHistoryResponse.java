package br.com.shiroshima.backend.dtos;

import java.time.Instant;
import java.util.List;

/**
 * GET /bank-history: the task bank at a moment, grouped like GET /mini-tasks (texts, names and deadlines as they are
 * now). `exactSince` is when the user's history became exact; before it, it is guessed. Null: exact all along.
 */
public record BankHistoryResponse(Instant exactSince, List<MiniTaskGroupResponse> groups) {
}
