package br.com.shiroshima.backend.services;

import java.time.Instant;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.repositories.MiniTaskEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * On start, gives the steps that have no event (those created before the bank history existed) a guessed history
 * and a BASELINE with their state now. From the BASELINE on, their history is exact. Finds nothing after the first
 * run, because every new step gets its events when it is created.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class MiniTaskEventBackfill implements ApplicationRunner {

    private final MiniTaskEventRepository miniTaskEventRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        int added = miniTaskEventRepository.backfill(Instant.now());
        if (added > 0) log.info("{} inferred step events added for the bank history", added);
    }
}
