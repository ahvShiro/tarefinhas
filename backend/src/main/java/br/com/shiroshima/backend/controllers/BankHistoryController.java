package br.com.shiroshima.backend.controllers;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import br.com.shiroshima.backend.dtos.BankHistoryResponse;
import br.com.shiroshima.backend.services.BankHistoryService;
import lombok.RequiredArgsConstructor;

/** Perfil › Histórico: the task bank at a past moment. */
@RestController
@RequestMapping("/bank-history")
@RequiredArgsConstructor
public class BankHistoryController {

    private final BankHistoryService bankHistoryService;

    /** `at`: an ISO-8601 instant, e.g. 2026-12-21T02:59:59.999Z (the end of 20/12 in São Paulo). */
    @GetMapping
    public BankHistoryResponse bankAt(@RequestParam(required = false) String at) {
        return bankHistoryService.bankAt(at);
    }
}
