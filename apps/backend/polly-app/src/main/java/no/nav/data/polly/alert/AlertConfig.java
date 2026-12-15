package no.nav.data.polly.alert;

import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.storage.StorageService;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.dao.OptimisticLockingFailureException;

import java.util.Optional;

@Slf4j
@Configuration
public class AlertConfig {

    @Bean
    public ApplicationRunner initEvents(
            StorageService storage,
            BehandlingRepository behandlingRepository,
            AlertService service
    ) {
        return (args) -> {
            try {
                storage.usingAppState(appState -> {
                    if (!appState.isAlertEventsInitialized()) {
                        PageRequest pageable = PageRequest.of(0, 10, Sort.by("id"));
                        Page<Behandling> page = null;
                        do {
                            page = behandlingRepository.findAll(
                                    Optional.ofNullable(page)
                                            .map(Page::nextPageable)
                                            .orElse(pageable)
                            );
                            page.get().forEach(p -> service.calculateEventsForProcess(p.getId()));
                        } while (page.hasNext());

                        appState.setAlertEventsInitialized(true);
                        log.info("Ran event alerts for {}", page.getTotalElements());
                    } else {
                        log.info("Skipping init alert events");
                    }
                });
            } catch (OptimisticLockingFailureException e) {
                // APP_STATE-raden har optimistisk låsing. Ved deploy starter begge replikaene
                // samtidig, og kun én får ta låsen. Taperen skal ikke feile oppstarten - da ville
                // poden gått i crash loop - men hoppe over initieringen som den andre kjører.
                log.info("Another instance is initializing alert events, skipping");
            }
        };
    }

}
